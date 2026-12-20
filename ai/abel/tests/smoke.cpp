#include "abel/abel.hpp"
#include <cassert>
int main(){
 auto d=abel::make_synthetic_training_set(20,12,10);
 abel::NeuralNetwork n;double loss=n.train(d,4,32,.002);assert(std::isfinite(loss));
 n.save("smoke.nn");abel::Abel a;bool threw=false;
 try{a.analyze(std::vector<double>(64,.3),8,8);}catch(...){threw=true;}assert(threw);
 a.load_model("smoke.nn");abel::Config c;c.target_average_spp=4;c.preview_spp=2;abel::Abel b(c);b.load_model("smoke.nn");
 auto r=b.analyze(std::vector<double>(64,.3),8,8);assert(r.extra_samples.size()==64);assert(std::abs(r.average_spp-4)<1e-9);
}
