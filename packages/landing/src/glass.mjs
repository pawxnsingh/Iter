// View and lighting are transformed into the blade's frame for volume integration.
const varyings = `
varying vec3 point, outerNormal, innerNormal, cameraRay, sunRay, world;
varying float hover;
const vec3 lamp = normalize(vec3(-.35,1.,-.55));
`;
export const vertexShader =
  varyings +
  `
attribute float lift;
void main(){
  mat4 placement = modelMatrix * instanceMatrix;
  world = (placement * vec4(position,1.)).xyz;
  point = position;
  innerNormal = normal;
  outerNormal = mat3(placement) * normal;
  cameraRay = normalize(cameraPosition - world) * mat3(placement);
  sunRay = lamp * mat3(placement);
  hover = lift;
  gl_Position = projectionMatrix * viewMatrix * vec4(world,1.);
}`;
export const fragmentShader =
  varyings +
  `
uniform vec3 tint, floorColor;
const vec3 halfExtent = vec3(.375,132./54.,.27);
float exitDistance(vec3 p, vec3 direction) {
  vec3 d=(halfExtent-p*sign(direction))/max(abs(direction),vec3(.0001));
  return min(min(d.x,d.y),d.z);
}
float bell(float x) { return exp(-x*x); }
vec3 saturated(vec3 c){
  float y = dot(c, vec3(.2126,.7152,.0722));
  return mix(vec3(y),c,1.05);
}
void main(){
  float gradient=clamp(.5+point.y/(2.*halfExtent.y),0.,1.);
  // Tint the reflection as well as the volume so dark pigments keep their hue.
  vec3 hue=tint/max(.0001,max(tint.r,max(tint.g,tint.b)));
  vec3 base=mix(1.29*tint+.035+.08*hue,.74*tint,gradient);
  vec3 incoming = refract(-normalize(cameraRay),normalize(innerNormal),.67);
  vec3 sunlight=normalize(sunRay);
  vec3 scatter=base*3.;
  float peak=max(.0001,max(base.r,max(base.g,base.b)));
  vec3 extinction=scatter+2.7*(1.-sqrt(base/peak))+.0001;
  const float stepSize=2.6/28.;
  vec3 transmission=exp(-extinction*stepSize);
  vec3 weight=scatter/extinction*(1.-transmission);
  float pathLength=exitDistance(point,incoming);
  float power=1.3195*pow(1.09-.6*dot(sunlight,incoming),-1.5);
  vec3 volume=vec3(0.),throughput=vec3(1.);
  for(int i=0;i<28;i++){
    float t=(float(i)+.5)*stepSize;
    if(t>pathLength)break;
    vec3 depth=extinction*exitDistance(point+t*incoming,sunlight);
    volume+=throughput*weight*(power*exp(-depth)+.3*exp(-.35*depth));
    throughput*=transmission;
  }
  vec3 N=normalize(outerNormal), V=normalize(cameraPosition-world), R=reflect(-V,N);
  float edge=1.-clamp(dot(N,V),0.,1.);
  float fresnel=.04+.96*pow(edge,5.);
  vec3 sky=mix(floorColor,.65*base+.07+.25*hue,smoothstep(-.5,.95,R.y));
  vec3 color=mix(volume+throughput*floorColor,sky,.65*fresnel);
  float gloss=.075*bell((R.y-.8)/.13)*smoothstep(.2,.5,R.z)+.045*bell((R.y-.9)/.1)*smoothstep(.25,.55,-R.z);
  if(R.y>.05){
    vec2 hit=(world.xz+R.xz*((7.-world.y)/R.y)+vec2(1.,12.5))/vec2(8.,5.5);
    gloss+=.14*exp(-1.6*dot(hit,hit));
  }
  float rim=smoothstep(.3,.55,N.y)*(1.-smoothstep(.86,.97,N.y));
  float light=.16*rim*smoothstep(.62,.98,(dot(N,lamp)+.45)/1.45);
  light+=gloss*(.75+.25*fresnel)+hover*(.13+.28*edge*edge+.34*bell((halfExtent.y-point.y)/.9));
  color+=light*(.35+.52*hue+.45*base);
  gl_FragColor=vec4(max(saturated(color),vec3(0.)),1.);
  #include <tonemapping_fragment>
  vec3 rgb=saturated(gl_FragColor.rgb)*.55;
  float l=clamp(dot(rgb,vec3(.2126,.7152,.0722)),0.,1.);
  float gamut=min(l/max(.00001,l-min(min(rgb.r,rgb.g),rgb.b)),(1.-l)/max(.00001,max(max(rgb.r,rgb.g),rgb.b)-l));
  gl_FragColor.rgb=mix(vec3(l),rgb,min(1.,gamut));
  #include <colorspace_fragment>
}`;
