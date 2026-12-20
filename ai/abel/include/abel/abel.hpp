#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <fstream>
#include <numeric>
#include <random>
#include <stdexcept>
#include <string>
#include <vector>

namespace abel {
constexpr int INPUTS=7, H1=16, H2=8;

struct Config {
    int preview_spp=2, max_extra=14;
    double target_average_spp=5.0;
};

struct Sample {
    std::array<double,INPUTS> x{};
    double y=0.0; // normalized observed pixel error, [0,1]
};

struct Report {
    int width=0,height=0;
    std::vector<double> predicted_noise;
    std::vector<int> extra_samples;
    double average_spp=0.0;
};

class NeuralNetwork {
public:
    NeuralNetwork() { initialize(0xAB31u); }

    void initialize(std::uint32_t seed) {
        std::mt19937 rng(seed);
        auto init=[&](auto& a,int fan_in) {
            std::normal_distribution<double> d(0.0,std::sqrt(2.0/fan_in));
            for(auto& v:a) v=d(rng);
        };
        init(w1_,INPUTS); b1_.fill(0.0);
        init(w2_,H1); b2_.fill(0.0);
        init(w3_,H2); b3_=0.0;
    }

    double predict(const std::array<double,INPUTS>& x) const {
        std::array<double,H1> a1{};
        std::array<double,H2> a2{};
        for(int i=0;i<H1;++i) {
            double z=b1_[i];
            for(int j=0;j<INPUTS;++j) z+=w1_[i*INPUTS+j]*x[j];
            a1[i]=std::max(0.0,z);
        }
        for(int i=0;i<H2;++i) {
            double z=b2_[i];
            for(int j=0;j<H1;++j) z+=w2_[i*H1+j]*a1[j];
            a2[i]=std::max(0.0,z);
        }
        double z=b3_;
        for(int j=0;j<H2;++j) z+=w3_[j]*a2[j];
        return sigmoid(z);
    }

    // Mini-batch Adam + backpropagation. Training data must be paired
    // preview/reference samples, not guessed labels.
    double train(const std::vector<Sample>& data,int epochs=250,int batch=64,double lr=0.002) {
        if(data.empty()) throw std::invalid_argument("Dataset vacio");
        AdamState opt(*this);
        std::vector<std::size_t> order(data.size());
        std::iota(order.begin(),order.end(),0);
        std::mt19937 rng(17);
        double last=0.0;
        for(int ep=0;ep<epochs;++ep) {
            std::shuffle(order.begin(),order.end(),rng);
            double loss=0.0; std::size_t seen=0;
            for(std::size_t start=0;start<order.size();start+=static_cast<std::size_t>(batch)) {
                Grad g;
                const auto end=std::min(order.size(),start+static_cast<std::size_t>(batch));
                for(std::size_t k=start;k<end;++k) {
                    const auto& s=data[order[k]];
                    Cache c=forward(s.x);
                    const double e=c.out-s.y;
                    loss+=e*e; ++seen;
                    double dz=2.0*e*c.out*(1.0-c.out);
                    g.b3+=dz;
                    for(int j=0;j<H2;++j) {
                        g.w3[j]+=dz*c.a2[j];
                        double da=dz*w3_[j];
                        double dz2=da*(c.z2[j]>0.0?1.0:0.0);
                        g.b2[j]+=dz2;
                        for(int i=0;i<H1;++i) {
                            g.w2[j*H1+i]+=dz2*c.a1[i];
                            double da1=dz2*w2_[j*H1+i];
                            double dz1=da1*(c.z1[i]>0.0?1.0:0.0);
                            g.b1[i]+=dz1;
                            for(int q=0;q<INPUTS;++q) g.w1[i*INPUTS+q]+=dz1*s.x[q];
                        }
                    }
                }
                g.scale(1.0/static_cast<double>(end-start));
                opt.step(*this,g,lr);
            }
            last=loss/static_cast<double>(seen);
        }
        return last;
    }

    void save(const std::string& path) const {
        std::ofstream f(path);
        if(!f) throw std::runtime_error("No se pudo guardar el modelo");
        f<<"ABEL_MLP_V1\n";
        write(f,w1_);write(f,b1_);write(f,w2_);write(f,b2_);write(f,w3_);f<<b3_<<"\n";
        if(!f) throw std::runtime_error("Error escribiendo el modelo");
    }
    void load(const std::string& path) {
        std::ifstream f(path); std::string magic;
        if(!(f>>magic) || magic!="ABEL_MLP_V1") throw std::runtime_error("Formato de modelo Abel invalido");
        read(f,w1_);read(f,b1_);read(f,w2_);read(f,b2_);read(f,w3_);
        if(!(f>>b3_)) throw std::runtime_error("Pesos incompletos");
    }

private:
    std::array<double,H1*INPUTS> w1_{}; std::array<double,H1> b1_{};
    std::array<double,H2*H1> w2_{}; std::array<double,H2> b2_{};
    std::array<double,H2> w3_{}; double b3_=0.0;
    static double sigmoid(double z) { z=std::clamp(z,-30.0,30.0);return 1.0/(1.0+std::exp(-z)); }
    template<class A> static void write(std::ofstream& f,const A& a){for(double v:a) f<<v<<" ";f<<"\n";}
    template<class A> static void read(std::ifstream& f,A& a){for(auto& v:a)if(!(f>>v))throw std::runtime_error("Pesos incompletos");}
    struct Cache {std::array<double,H1> z1{},a1{};std::array<double,H2> z2{},a2{};double out=0;};
    Cache forward(const std::array<double,INPUTS>& x) const {
        Cache c;
        for(int i=0;i<H1;++i){c.z1[i]=b1_[i];for(int j=0;j<INPUTS;++j)c.z1[i]+=w1_[i*INPUTS+j]*x[j];c.a1[i]=std::max(0.0,c.z1[i]);}
        for(int i=0;i<H2;++i){c.z2[i]=b2_[i];for(int j=0;j<H1;++j)c.z2[i]+=w2_[i*H1+j]*c.a1[j];c.a2[i]=std::max(0.0,c.z2[i]);}
        double z=b3_;for(int j=0;j<H2;++j)z+=w3_[j]*c.a2[j];c.out=sigmoid(z);return c;
    }
    struct Grad {
        std::array<double,H1*INPUTS>w1{};std::array<double,H1>b1{};
        std::array<double,H2*H1>w2{};std::array<double,H2>b2{};
        std::array<double,H2>w3{};double b3=0;
        void scale(double s){
            for(auto&v:w1)v*=s; for(auto&v:b1)v*=s;
            for(auto&v:w2)v*=s; for(auto&v:b2)v*=s;
            for(auto&v:w3)v*=s; b3*=s;
        }
    };
    struct AdamState {
        Grad m,v; std::uint64_t t=0;
        explicit AdamState(const NeuralNetwork&) {}
        void step(NeuralNetwork& n,const Grad& g,double lr) {
            ++t; const double c1=1-std::pow(.9,static_cast<double>(t)),c2=1-std::pow(.999,static_cast<double>(t));
            update(n.w1_,m.w1,v.w1,g.w1,lr,c1,c2);update(n.b1_,m.b1,v.b1,g.b1,lr,c1,c2);
            update(n.w2_,m.w2,v.w2,g.w2,lr,c1,c2);update(n.b2_,m.b2,v.b2,g.b2,lr,c1,c2);
            update(n.w3_,m.w3,v.w3,g.w3,lr,c1,c2);
            m.b3=.9*m.b3+.1*g.b3;v.b3=.999*v.b3+.001*g.b3*g.b3;
            n.b3_-=lr*(m.b3/c1)/(std::sqrt(v.b3/c2)+1e-8);
        }
        template<class A> static void update(A& p,A& m,A& v,const A& g,double lr,double c1,double c2){
            for(std::size_t i=0;i<p.size();++i){m[i]=.9*m[i]+.1*g[i];v[i]=.999*v[i]+.001*g[i]*g[i];p[i]-=lr*(m[i]/c1)/(std::sqrt(v[i]/c2)+1e-8);}
        }
    };
};

inline std::array<double,INPUTS> extract_features(const std::vector<double>& img,int w,int h,int x,int y) {
    auto at=[&](int xx,int yy){xx=std::clamp(xx,0,w-1);yy=std::clamp(yy,0,h-1);return img[static_cast<std::size_t>(yy)*w+xx];};
    double sum=0,sum2=0,lo=1e9,hi=-1e9;
    for(int dy=-1;dy<=1;++dy)for(int dx=-1;dx<=1;++dx){double v=at(x+dx,y+dy);sum+=v;sum2+=v*v;lo=std::min(lo,v);hi=std::max(hi,v);}
    const double mean=sum/9.0,var=std::max(0.0,sum2/9.0-mean*mean),c=at(x,y);
    const double gx=at(x+1,y)-at(x-1,y),gy=at(x,y+1)-at(x,y-1);
    const double lap=std::abs(4*c-at(x-1,y)-at(x+1,y)-at(x,y-1)-at(x,y+1));
    // Fixed normalization keeps train/runtime feature contracts identical.
    return {std::clamp(std::sqrt(var)/0.25,0.0,1.0),
            std::clamp(std::sqrt(gx*gx+gy*gy)/0.7,0.0,1.0),
            std::clamp(std::abs(c-mean)/0.25,0.0,1.0),
            std::clamp(lap/0.8,0.0,1.0),
            std::clamp(c,0.0,1.0),
            std::clamp((hi-lo)/0.8,0.0,1.0),
            std::clamp(var/0.08,0.0,1.0)};
}

inline std::vector<Sample> make_synthetic_training_set(int scenes=180,int w=40,int h=28) {
    std::vector<Sample> data; data.reserve(static_cast<std::size_t>(scenes)*w*h);
    std::mt19937 rng(8128); std::uniform_real_distribution<double> u(0,1);
    std::normal_distribution<double> normal(0,1);
    for(int s=0;s<scenes;++s){
        const int type=s%5; const double noise_sigma=.015+u(rng)*.16;
        std::vector<double> clean(w*h),noisy(w*h);
        const double cx=u(rng)*w,cy=u(rng)*h,r=4+u(rng)*std::min(w,h)*.35;
        for(int y=0;y<h;++y)for(int x=0;x<w;++x){
            double v=.15+.45*x/w+.12*y/h;
            const double dx=x-cx,dy=y-cy,dist=std::sqrt(dx*dx+dy*dy);
            if(type==0 && dist<r)v+=.28;
            if(type==1 && x>w/2)v+=.32;
            if(type==2 && ((x/4+y/4)%2==0))v+=.18;
            if(type==3 && dist<r)v+=.2*(1.0-dist/r);
            if(type==4)v+=.12*std::sin(x*.22)*std::cos(y*.31);
            v=std::clamp(v,0.0,1.0);
            const auto i=static_cast<std::size_t>(y)*w+x;
            clean[i]=v;noisy[i]=std::clamp(v+normal(rng)*noise_sigma,0.0,1.0);
        }
        for(int y=0;y<h;++y)for(int x=0;x<w;++x){
            auto f=extract_features(noisy,w,h,x,y);
            const auto i=static_cast<std::size_t>(y)*w+x;
            // Label is the measured absolute reconstruction error, normalized.
            data.push_back({f,std::clamp(std::abs(noisy[i]-clean[i])*4.0,0.0,1.0)});
        }
    }
    return data;
}

class Abel {
public:
    explicit Abel(Config c={}):cfg_(c){}
    void load_model(const std::string& path){net_.load(path);ready_=true;}
    void save_model(const std::string& path)const{net_.save(path);}
    bool ready()const{return ready_;}
    Report analyze(const std::vector<double>& preview,int w,int h)const{
        if(!ready_)throw std::runtime_error("Abel necesita un modelo entrenado: load_model()");
        if(w<=0||h<=0||preview.size()!=static_cast<std::size_t>(w)*h)throw std::invalid_argument("Imagen invalida");
        Report r;r.width=w;r.height=h;r.predicted_noise.resize(preview.size());r.extra_samples.assign(preview.size(),0);
        double total=0;
        for(double v:preview)if(!std::isfinite(v))throw std::invalid_argument("Pixel no finito");
        for(int y=0;y<h;++y)for(int x=0;x<w;++x){
            auto i=static_cast<std::size_t>(y)*w+x;
            r.predicted_noise[i]=net_.predict(extract_features(preview,w,h,x,y));
            total+=r.predicted_noise[i];
        }
        const int budget=std::clamp(static_cast<int>(std::llround((cfg_.target_average_spp-cfg_.preview_spp)*preview.size())),0,cfg_.max_extra*static_cast<int>(preview.size()));
        if(total>1e-12){
            std::vector<double> rem(preview.size());
            int used=0;
            for(std::size_t i=0;i<preview.size();++i){double ideal=budget*r.predicted_noise[i]/total;int v=std::min(cfg_.max_extra,static_cast<int>(std::floor(ideal)));r.extra_samples[i]=v;rem[i]=ideal-std::floor(ideal);used+=v;}
            while(used<budget){std::size_t best=0;for(std::size_t i=1;i<rem.size();++i)if(rem[i]>rem[best])best=i;if(rem[best]<0)break;++r.extra_samples[best];rem[best]=-1;++used;}
        }
        const int sum=std::accumulate(r.extra_samples.begin(),r.extra_samples.end(),0);
        r.average_spp=cfg_.preview_spp+static_cast<double>(sum)/preview.size();return r;
    }
private:
    Config cfg_;NeuralNetwork net_;bool ready_=false;
};
} // namespace abel
