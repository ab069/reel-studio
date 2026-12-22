// shot counts script lines and their progress. Every fourth line repeats the four camera setups.
float s4 = shot-4.0*floor(shot*0.25);
float go = s4-floor(s4);
float zoom = 1.0+0.1*go;
float ox = 0.0;
float oy = 0.0;
if(s4>=1.0 && s4<2.0){ zoom = 1.6+0.3*go; ox = -0.2+0.12*go; oy = -0.07; }
if(s4>=2.0 && s4<3.0){ zoom = 2.3+0.3*go; ox = 0.27+0.05*go; oy = -0.11; }
if(s4>=3.0){ zoom = 1.45-0.5*go; }
// Orthographic rays. Positive z faces the camera. Rotate into the ring plane.
float x = (px-W*0.5)/S/zoom+ox;
float y = (py-H*0.5)/S/zoom+oy;
float a = 0.34+0.14*sin(t*0.62)-(s4>=1.0 && s4<2.0 ? 0.75 : 0.0);
float u = x*cos(a)-y*sin(a);
float v = y*cos(a)+x*sin(a);
float tilt = 0.32+0.15*cos(t*0.55);
float r = sqrt(u*u+v*v);
float R = 0.244+0.017*sin(t*0.63);
float haze = 0.023/(0.045+abs(r-R));
float star = sin(floor(px*380.0/S)*74.13+floor(py*380.0/S)*37.25);
float glow = star>0.99996 ? 0.5+0.3*sin(t+px/S*13.0) : 0.0;
float red = 0.027+haze*0.28+glow;
float green = 0.043+haze*0.38+glow;
float blue = 0.11+haze*0.85+glow;
float z = -2.0;
if(r<R){
  z = sqrt(R*R-r*r);
  float lat = (v*sqrt(1.0-tilt*tilt)-z*tilt)/R;
  float bands = 0.55+0.22*sin(lat*19.0+sin(u*21.0+t)*0.45)+0.1*cos(lat*49.0+sin(u*30.0+t))+0.04*sin(lat*170.0);
  float light = 0.13+0.88*max(0.0,(-0.51*x-0.68*y+0.52*z)/R);
  float rim = pow(1.0-z/R,3.0);
  red = (0.68+bands*0.57)*light+rim*0.21;
  green = (0.22+bands*0.69)*light+rim*0.4;
  blue = (0.22+bands*0.37)*light+0.09+rim*0.63;
}
float d = sqrt(u*u+v*v/(tilt*tilt))/R;
float depth = v*sqrt(1.0-tilt*tilt)/tilt;
if(depth>z && d>1.29 && d<2.0 && (d<1.69 || d>1.74)){
  float dust = (0.66+0.16*cos(d*31.0)+0.08*sin(d*249.0))*(d>1.92?0.52:1.0);
  if(u>0.0 && abs(v)<0.052 && depth<0.0) dust *= 0.47;
  red = dust*1.23;
  green = dust*1.14;
  blue = dust;
}
float q = t*0.94-1.4;
float mx = u-0.43*cos(q);
float my = v-0.2*sin(q);
float m = mx*mx+my*my;
if(m<0.0016 && 0.39*sin(q)>z){
  float l = 0.18+max(0.0,(-0.6*mx-0.6*my+0.53*sqrt(0.0016-m))*25.0);
  red = l*0.66;
  green = l*0.85;
  blue = l;
}
