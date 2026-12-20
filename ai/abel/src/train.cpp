#include "abel/abel.hpp"
#include <iostream>
int main(int argc,char**argv){
    const std::string out=argc>1?argv[1]:"abel_model.nn";
    const int scenes=argc>2?std::max(20,std::atoi(argv[2])):180;
    std::cout<<"ABEL Neural Trainer | generating paired synthetic scenes...\n";
    auto data=abel::make_synthetic_training_set(scenes);
    abel::NeuralNetwork net;
    const double loss=net.train(data,350,128,0.002);
    net.save(out);
    std::cout<<"Samples: "<<data.size()<<"\nFinal training MSE: "<<loss<<"\nSaved model: "<<out<<"\n";
    std::cout<<"Note: synthetic pretraining only; fine-tune with Adán paired renders for real-scene quality.\n";
}