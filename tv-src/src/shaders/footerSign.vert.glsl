// Footer sign: passes the view- and object-space normals so the fragment
// shader can tell the letter faces, their bevels and their walls apart.
varying vec3 vN;     // view-space normal
varying vec3 vObjN;  // object-space normal; |z| is 1 on a face, 0 on a wall
varying vec3 vView;  // view-space position

void main() {
  vObjN = normal;
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}
