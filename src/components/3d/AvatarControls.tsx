import { useEffect, useRef } from 'react';
import { OrbitControls } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import type { OrbitControls as OrbitControlsImpl } from 'three-stdlib';

export type CameraView = 'front' | 'back' | 'left' | 'right';
export type CameraCommand = { id: number; type: 'view'; view: CameraView } | { id: number; type: 'zoom'; direction: -1 | 1 };
export type CameraCommandInput = { type: 'view'; view: CameraView } | { type: 'zoom'; direction: -1 | 1 };

const VIEW_POSITIONS: Record<CameraView, Vector3> = {
  front: new Vector3(0, 0, 3.8),
  back: new Vector3(0, 0, -3.8),
  left: new Vector3(-3.8, 0, 0),
  right: new Vector3(3.8, 0, 0),
};

export function AvatarControls({ command }: { command: CameraCommand | null }) {
  const controls = useRef<OrbitControlsImpl>(null);
  const { camera } = useThree();
  const destination = useRef(new Vector3(0, 0, 3.8));
  const focus = useRef(new Vector3(0, 0, 0));
  const animating = useRef(false);

  useEffect(() => {
    if (!command) return;
    if (command.type === 'view') {
      destination.current.copy(VIEW_POSITIONS[command.view]);
      focus.current.set(0, 0, 0);
      animating.current = true;
      return;
    }
    const currentDistance = camera.position.distanceTo(controls.current?.target ?? focus.current);
    const nextDistance = MathUtils.clamp(currentDistance * (command.direction > 0 ? 0.82 : 1.22), 2.25, 7.5);
    const direction = camera.position.clone().sub(controls.current?.target ?? focus.current).normalize();
    destination.current.copy(direction.multiplyScalar(nextDistance).add(controls.current?.target ?? focus.current));
    animating.current = true;
  }, [camera, command]);

  useFrame(() => {
    const orbit = controls.current;
    if (!orbit) return;
    if (animating.current) {
      camera.position.lerp(destination.current, 0.09);
      orbit.target.lerp(focus.current, 0.09);
      if (camera.position.distanceTo(destination.current) < 0.01 && orbit.target.distanceTo(focus.current) < 0.01) {
        camera.position.copy(destination.current);
        orbit.target.copy(focus.current);
        animating.current = false;
      }
    }
    orbit.update();
  });

  return <OrbitControls ref={controls} makeDefault enableRotate enableZoom enablePan={false} enableDamping dampingFactor={0.075} rotateSpeed={0.7} zoomSpeed={0.8} minDistance={2.25} maxDistance={7.5} minPolarAngle={0.12} maxPolarAngle={Math.PI - 0.12} />;
}
