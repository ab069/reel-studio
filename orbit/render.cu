#include <cstdio>
#include <cstdlib>
#include <cuda_runtime.h>
__global__ void draw(uchar4 *out,int w,int h,float t,float shot){
  int i=blockIdx.x*blockDim.x+threadIdx.x;
  if(i>=w*h)return;
  float W=w,H=h,S=w<h?w:h,px=i%w+0.5f,py=i/w+0.5f;
  #define max(a,b) fmax(double(a),double(b))
  #define abs(x) fabs(double(x))
  #include "planet.inc"
  #undef abs
  #undef max
  out[i]=make_uchar4(fmin(255.,red*255.),fmin(255.,green*255.),fmin(255.,blue*255.),255);
}
int main(int argc,char** argv){
  if(argc!=5)return 1;
  int w=atoi(argv[1]),h=atoi(argv[2]),fps=atoi(argv[3]),n=atoi(argv[4]);
  if(w<1||w>1920||h<1||h>1920||fps<1||fps>60||n<1||n>18000)return 2;
  size_t size=w*h*4;
  uchar4 *device,*host=(uchar4*)malloc(size);
  if(!host||cudaMalloc(&device,size)!=cudaSuccess)return 3;
  for(int j=0;j<n;j++){
    draw<<<(w*h+255)/256,256>>>(device,w,h,float(j)/fps,4.0f*j/n);
    if(cudaMemcpy(host,device,size,cudaMemcpyDeviceToHost)!=cudaSuccess||fwrite(host,1,size,stdout)!=size)return 4;
  }
  cudaFree(device);
  free(host);
}
