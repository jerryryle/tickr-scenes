// three.js cut down to its maths classes, for the headless check (scene.mk `headless`): a module
// bundled against this in place of three.js that reaches any other class (a mesh, a material, the
// renderer) fails to build.
export { MathUtils, Vector2, Vector3, Vector4, Matrix3, Matrix4, Quaternion, Euler, Color, Box2, Box3, Sphere, Plane, Ray, Line3, Triangle, Spherical } from "three";
