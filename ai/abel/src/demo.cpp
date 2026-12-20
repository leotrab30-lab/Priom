#include "abel/abel.hpp"
#include <iostream>
#include <random>
int main(){
    abel::NeuralNetwork trainer;
    auto data=abel::make_synthetic_training_set(100);
    std::cout<<"Training Abel MLP...\n";
    std::cout<<"Final MSE: "<<trainer.train(data,300,128,0.002)<<"\n";
    trainer.save("abel_model.nn");
    abel::Config cfg;cfg.preview_spp=2;cfg.target_average_spp=5;cfg.max_extra=14;
    abel::Abel abel(cfg);abel.load_model("abel_model.nn");
    const int w=64,h=40;std::vector<double> img(w*h);
    std::mt19937 rng(5);std::normal_distribution<double> n(0,.06);
    for(int y=0;y<h;++y)for(int x=0;x<w;++x){
        double v=(x>w/3&&x<2*w/3&&y>h/4&&y<3*h/4)?.78:.22;
        img[y*w+x]=std::clamp(v+n(rng),0.0,1.0);
    }
    auto report=abel.analyze(img,w,h);
    std::cout<<"Neural inference complete. Average spp: "<<report.average_spp<<"\n";
    std::cout<<"Model: abel_model.nn | Pixels: "<<w*h<<"\n";
}