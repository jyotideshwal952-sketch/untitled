import { Suspense } from 'react';
import { Html } from '@react-three/drei';
import { Canvas } from '@react-three/fiber';
import { AvatarControls, CameraCommand } from './AvatarControls';
import { ModelLoader } from './ModelLoader';

export interface AvatarSceneProps {
  modelUrl: string;
  command: CameraCommand | null;
  onModelLoaded?: () => void;
}

function SceneLoading() {
  return <Html center><div className="avatar-scene-loading"><span className="avatar-loader-ring" />Loading 3D model…</div></Html>;
}

export function AvatarScene({ modelUrl, command, onModelLoaded }: AvatarSceneProps) {
  return (
    <Canvas camera={{ position: [0, 0, 3.8], fov: 34, near: 0.1, far: 100 }} dpr={[1, 1.75]} gl={{ antialias: true, alpha: false }}>
      <color attach="background" args={['#f5f4f1']} />
      <ambientLight intensity={1.25} />
      <hemisphereLight args={['#f5f1e9', '#b4aaa0', 1.15]} />
      <directionalLight position={[3, 5, 4]} intensity={2.3} castShadow />
      <directionalLight position={[-4, 2, -3]} intensity={1.1} />
      <Suspense fallback={<SceneLoading />}>
        <ModelLoader modelUrl={modelUrl} onLoaded={onModelLoaded} />
      </Suspense>
      <AvatarControls command={command} />
    </Canvas>
  );
}
