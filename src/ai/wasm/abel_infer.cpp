// Inferencia de Abel en C++17 freestanding para WASM (sin Emscripten).
// Reimplementada desde la lógica revisada de ai/abel/include/abel/abel.hpp:
// features 7 con normalización fija y MLP 7->16->8->1 sigmoid.
// Memoria lineal: preview f32 en offset 65536, pesos f32 tras la preview,
// salida de ruido f32 tras los pesos. El host coloca los datos y llama.
extern "C" {
static float clamp01(float v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
static float sqrtf_(float v) { return __builtin_sqrtf(v); }
static float fabsf_(float v) { return v < 0 ? -v : v; }
static float expf_(float x) {
  // Aproximación suficiente para sigmoid (error < 1e-5 en [-12,12]).
  if (x < -12) return 0; if (x > 12) return 162754.79f;
  int k = (int)(x * 1.44269504f + (x >= 0 ? 0.5f : -0.5f));
  float r = x - k * 0.69314718f;
  float p = 1 + r * (1 + r * (0.5f + r * (0.16666667f + r * (0.041666668f + r * 0.008333334f))));
  float pow2 = 1.0f;
  if (k >= 0) { for (int i = 0; i < k; i++) pow2 *= 2; }
  else { for (int i = 0; i < -k; i++) pow2 *= 0.5f; }
  return p * pow2;
}
static float sigmoid(float x) { return 1.0f / (1.0f + expf_(-x)); }

// w: 273 pesos en orden w1(112) b1(16) w2(128) b2(8) w3(8) b3(1)
static float predict(const float* w, const float* f) {
  float h1[16], h2[8];
  for (int j = 0; j < 16; j++) {
    float s = w[112 + j];
    for (int i = 0; i < 7; i++) s += f[i] * w[i * 16 + j];
    h1[j] = sigmoid(s);
  }
  for (int j = 0; j < 8; j++) {
    float s = w[112 + 16 + 128 + j];
    for (int i = 0; i < 16; i++) s += h1[i] * w[128 + i * 8 + j];
    h2[j] = sigmoid(s);
  }
  float s = w[272];
  for (int i = 0; i < 8; i++) s += h2[i] * w[264 + i];
  return sigmoid(s);
}

__attribute__((export_name("abel_predict_image")))
void abel_predict_image(const float* preview, int width, int height,
                        const float* weights, float* outNoise) {
  for (int y = 0; y < height; y++) {
    for (int x = 0; x < width; x++) {
      float sum = 0, sq = 0, lo = 1e9f, hi = -1e9f;
      for (int dy = -1; dy <= 1; dy++) for (int dx = -1; dx <= 1; dx++) {
        int xx = x + dx < 0 ? 0 : (x + dx >= width ? width - 1 : x + dx);
        int yy = y + dy < 0 ? 0 : (y + dy >= height ? height - 1 : y + dy);
        float v = preview[yy * width + xx];
        sum += v; sq += v * v;
        if (v < lo) lo = v; if (v > hi) hi = v;
      }
      float mean = sum / 9, var = sq / 9 - mean * mean;
      if (var < 0) var = 0;
      float c = preview[y * width + x];
      int xl = x > 0 ? x - 1 : 0, xr = x < width - 1 ? x + 1 : width - 1;
      int yu = y > 0 ? y - 1 : 0, yd = y < height - 1 ? y + 1 : height - 1;
      float gx = preview[y * width + xr] - preview[y * width + xl];
      float gy = preview[yd * width + x] - preview[yu * width + x];
      float lap = fabsf_(preview[y * width + xl] + preview[y * width + xr] +
                         preview[yu * width + x] + preview[yd * width + x] - 4 * c);
      float f[7] = {
        clamp01(sqrtf_(var) / 0.25f),
        clamp01(sqrtf_(gx * gx + gy * gy) / 0.7f),
        clamp01(fabsf_(c - mean) / 0.25f),
        clamp01(lap / 0.8f),
        clamp01(c),
        clamp01((hi - lo) / 0.8f),
        clamp01(var / 0.08f),
      };
      outNoise[y * width + x] = predict(weights, f);
    }
  }
}
} // extern "C"
