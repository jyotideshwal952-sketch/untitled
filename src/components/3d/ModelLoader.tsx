import { useEffect, useMemo } from 'react';
import { useGLTF } from '@react-three/drei';
import { Box3, Vector3 } from 'three';
import { clone as cloneSkinnedModel } from 'three/examples/jsm/utils/SkeletonUtils.js';

export interface ModelLoaderProps {
  modelUrl: string;
  targetHeight?: number;
  onLoaded?: () => void;
}

/** Loads and frames a real GLB/GLTF avatar. No synthetic human fallback is rendered. */
export function ModelLoader({ modelUrl, targetHeight = 1.72, onLoaded }: ModelLoaderProps) {
  const { scene } = useGLTF(modelUrl);
  const avatar = useMemo(() => {
    const model = cloneSkinnedModel(scene);
    model.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(model);
    const size = bounds.getSize(new Vector3());
    const center = bounds.getCenter(new Vector3());
    const scale = size.y > 0 ? targetHeight / size.y : 1;
    model.scale.setScalar(scale);
    model.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    model.updateMatrixWorld(true);
    return model;
  }, [scene, targetHeight]);

  useEffect(() => { onLoaded?.(); }, [onLoaded]);

  return <primitive object={avatar} dispose={null} />;
}

export function clearModelCache(modelUrl: string) {
  useGLTF.clear(modelUrl);
}
