import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export interface ModelView {
  ready: Promise<void>;
  turn: (direction: number) => void;
  zoom: (direction: number) => void;
  reset: () => void;
  dispose: () => void;
}

function disposeModel(root: THREE.Object3D) {
  root.traverse(object => {
    if (!(object instanceof THREE.Mesh)) return;
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      for (const value of Object.values(material)) {
        if (value instanceof THREE.Texture) value.dispose();
      }
      material.dispose();
    }
  });
}

/** A single visible model, rendered only after load, resizing or user interaction. */
export function createModelView(host: HTMLElement, url: string, interactive: boolean, onFailure: () => void): ModelView {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'low-power' });
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-2, 2, 2, -2, .01, 1000);
  const target = new THREE.Vector3();
  const homePosition = new THREE.Vector3();
  let controls: OrbitControls | undefined;
  let environment: THREE.WebGLRenderTarget | undefined;
  let observer: ResizeObserver | undefined;
  let disposed = false;
  let loaded = false;
  let root: THREE.Object3D | undefined;
  let radius = 1;
  let fittedWidth = 2;
  let fittedHeight = 2;
  let frame = 0;

  const render = () => {
    if (disposed || !loaded || document.hidden) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      if (!disposed) renderer.render(scene, camera);
    });
  };
  const resize = () => {
    if (disposed) return;
    const width = Math.max(1, host.clientWidth), height = Math.max(1, host.clientHeight);
    const aspect = width / height;
    const halfHeight = interactive
      ? radius * 1.04 / Math.min(1, aspect)
      : Math.max(fittedHeight / 2, fittedWidth / (2 * aspect)) * 1.08;
    camera.left = -halfHeight * aspect;
    camera.right = halfHeight * aspect;
    camera.top = halfHeight;
    camera.bottom = -camera.top;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    render();
  };
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    cancelAnimationFrame(frame);
    observer?.disconnect();
    controls?.dispose();
    document.removeEventListener('visibilitychange', render);
    renderer.domElement.removeEventListener('webglcontextlost', contextLost);
    if (root) disposeModel(root);
    environment?.dispose();
    renderer.dispose();
    renderer.forceContextLoss();
    renderer.domElement.remove();
  };
  const contextLost = (event: Event) => {
    event.preventDefault();
    if (disposed) return;
    dispose();
    onFailure();
  };

  try {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setClearColor(0, 0);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    renderer.domElement.setAttribute('aria-hidden', 'true');
    renderer.domElement.tabIndex = -1;
    renderer.domElement.addEventListener('webglcontextlost', contextLost);
    host.appendChild(renderer.domElement);
    controls = new OrbitControls(camera, renderer.domElement);
    controls.enabled = interactive;
    controls.enablePan = false;
    controls.enableZoom = interactive;
    controls.enableDamping = false;
    controls.minPolarAngle = .18;
    controls.maxPolarAngle = Math.PI * .84;
    controls.minZoom = .7;
    controls.maxZoom = 2.6;

    const pmrem = new THREE.PMREMGenerator(renderer);
    const room = new RoomEnvironment();
    try {
      environment = pmrem.fromScene(room, .04);
      scene.environment = environment.texture;
      scene.environmentIntensity = .6;
    } finally {
      room.dispose();
      pmrem.dispose();
    }
    if (disposed) throw new Error('3D context unavailable');

    scene.add(new THREE.HemisphereLight(0xe9f3ff, 0xa89e8c, .9));
    const key = new THREE.DirectionalLight(0xffefcf, 2);
    key.position.set(-3, 5, 5);
    scene.add(key);
    const fill = new THREE.DirectionalLight(0xb9ddff, .8);
    fill.position.set(4, 2, 1);
    scene.add(fill);
    const rim = new THREE.DirectionalLight(0xffe5ac, 1);
    rim.position.set(1, 3, -4);
    scene.add(rim);

    observer = new ResizeObserver(resize);
    observer.observe(host);
    controls.addEventListener('change', render);
    document.addEventListener('visibilitychange', render);
    const direction = url.includes('/characters/') ? new THREE.Vector3(.20, .16, 1)
      : url.includes('/ui/') ? new THREE.Vector3(.07, .07, 1)
      : new THREE.Vector3(.44, .62, 1);

    const ready = new GLTFLoader().loadAsync(url).then(gltf => {
      if (disposed) { disposeModel(gltf.scene); return; }
      root = gltf.scene;
      scene.add(root);
      const bounds = new THREE.Box3().setFromObject(root);
      if (bounds.isEmpty()) throw new Error('Empty model');
      bounds.getCenter(target);
      radius = bounds.getBoundingSphere(new THREE.Sphere()).radius;
      homePosition.copy(target).addScaledVector(direction.clone().normalize(), radius * 5);
      camera.position.copy(homePosition);
      camera.near = Math.max(.001, radius / 100);
      camera.far = radius * 20;
      controls?.target.copy(target);
      controls?.update();
      // Fit the visible silhouette rather than the world's longest axis.
      const viewRotation = camera.quaternion.clone().invert();
      const projectedBounds = new THREE.Box3();
      const point = new THREE.Vector3();
      root.traverse(object => {
        if (!(object instanceof THREE.Mesh)) return;
        const positions = object.geometry.getAttribute('position');
        for (let i = 0; i < positions.count; i++) {
          point.fromBufferAttribute(positions, i).applyMatrix4(object.matrixWorld).sub(target).applyQuaternion(viewRotation);
          projectedBounds.expandByPoint(point);
        }
      });
      const projectedSize = projectedBounds.getSize(new THREE.Vector3());
      fittedWidth = Math.max(projectedSize.x, .001);
      fittedHeight = Math.max(projectedSize.y, .001);
      if (!interactive) {
        const offset = projectedBounds.getCenter(new THREE.Vector3());
        offset.z = 0;
        offset.applyQuaternion(camera.quaternion);
        target.add(offset);
        homePosition.add(offset);
        camera.position.copy(homePosition);
        controls?.target.copy(target);
        controls?.update();
      }
      loaded = true;
      resize();
      // Draw once synchronously before the PNG placeholder fades away.
      renderer.render(scene, camera);
    });
    resize();
    return {
      ready,
      turn(direction) {
        if (!loaded || disposed) return;
        camera.position.sub(target).applyAxisAngle(new THREE.Vector3(0, 1, 0), direction * Math.PI / 8).add(target);
        controls?.update();
        render();
      },
      zoom(direction) {
        if (!loaded || disposed) return;
        camera.zoom = THREE.MathUtils.clamp(camera.zoom * (direction > 0 ? 1.18 : 1 / 1.18), .7, 2.6);
        camera.updateProjectionMatrix();
        render();
      },
      reset() {
        if (!loaded || disposed) return;
        camera.position.copy(homePosition);
        camera.zoom = 1;
        camera.updateProjectionMatrix();
        controls?.target.copy(target);
        controls?.update();
        render();
      },
      dispose,
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
