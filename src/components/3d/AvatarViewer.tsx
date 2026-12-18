import { Component, useCallback, useState } from 'react';
import type { ErrorInfo, ReactNode } from 'react';
import { ArrowLeft, Camera, RotateCcw, ZoomIn, ZoomOut } from 'lucide-react';
import { AvatarScene } from './AvatarScene';
import type { CameraCommand, CameraCommandInput, CameraView } from './AvatarControls';
import { clearModelCache } from './ModelLoader';

export type AvatarAudience = 'Women' | 'Men' | 'Children' | 'Girl' | 'OldWomen' | 'OldMen';

const MODEL_URLS: Record<AvatarAudience, string> = {
  Women: '/models/female-avatar.glb',
  Men: '/models/realistic-young-indian-man.glb',
  Children: '/models/child-base-body-mesh.glb',
  Girl: '/models/realistic-little-girl.glb',
  OldWomen: '/models/realistic-old-woman.glb',
  OldMen: '/models/realistic-old-man.glb',
};

interface SceneErrorBoundaryProps {
  children: ReactNode;
  fallback: (error: Error) => ReactNode;
}

interface SceneErrorBoundaryState { error: Error | null; }

class SceneErrorBoundary extends Component<SceneErrorBoundaryProps, SceneErrorBoundaryState> {
  state: SceneErrorBoundaryState = { error: null };
  static getDerivedStateFromError(error: Error): SceneErrorBoundaryState { return { error }; }
  componentDidCatch(error: Error, _info: ErrorInfo) { console.error('3D avatar scene failed to load:', error); }
  render() { return this.state.error ? this.props.fallback(this.state.error) : this.props.children; }
}

export interface AvatarViewerProps { audience?: AvatarAudience; onBack?: () => void; }

export function AvatarViewer({ audience = 'Women', onBack }: AvatarViewerProps) {
  const modelUrl = MODEL_URLS[audience];
  const audienceLabel = audience === 'OldMen' ? 'Older man' : audience === 'OldWomen' ? 'Older woman' : audience === 'Girl' ? 'Little girl' : audience === 'Children' ? 'Child' : audience === 'Men' ? 'Male' : 'Female';
  const modelFileName = audience === 'OldMen' ? 'realistic-old-man.glb' : audience === 'OldWomen' ? 'realistic-old-woman.glb' : audience === 'Girl' ? 'realistic-little-girl.glb' : audience === 'Children' ? 'child-base-body-mesh.glb' : audience === 'Men' ? 'realistic-young-indian-man.glb' : 'female-avatar.glb';
  const [command, setCommand] = useState<CameraCommand | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [modelLoaded, setModelLoaded] = useState(false);
  const handleModelLoaded = useCallback(() => setModelLoaded(true), []);
  const issue = (next: CameraCommandInput) => setCommand({ ...next, id: Date.now() } as CameraCommand);
  const retry = () => {
    clearModelCache(modelUrl);
    setModelLoaded(false);
    setRetryKey((key) => key + 1);
  };

  return (
    <main className="fashion3d-page">
      <header className="fashion3d-header">
        <div className="fashion3d-header-copy">
          {onBack && <button type="button" className="fashion3d-back" onClick={onBack}><ArrowLeft size={16} /> Back to shop</button>}
          <span className="fashion3d-eyebrow">VASTRA - VIRTUAL ATELIER</span>
          <h1>Meet your fitting room.</h1>
          <p>Explore your look from every angle in a calm, beautifully lit 3D studio.</p>
        </div>
        <span className="fashion3d-phase"><span /> PHASE 1 - AVATAR VIEWER</span>
      </header>

      <section className="fashion3d-workspace" aria-label="3D avatar viewer">
        <div className="fashion3d-viewer-card">
          <div className="fashion3d-viewer-topline"><span><span className="viewer-live-dot" /> 3D FITTING ROOM</span><span>{audienceLabel.toUpperCase()} - FRONT VIEW</span></div>
          <div className="fashion3d-canvas-wrap">
            <SceneErrorBoundary key={`${audience}-${retryKey}`} fallback={(error) => <div className="avatar-error" role="alert"><div className="avatar-error-icon"><Camera size={22} /></div><h2>{audienceLabel} model could not load</h2><p>Check that this model file is present:</p><code>public/models/{modelFileName}</code><p className="avatar-error-detail">{error.message?.slice(0, 180) || 'The model file could not be loaded.'}</p><button type="button" onClick={retry}>Try loading again <RotateCcw size={15} /></button></div>}>
              <AvatarScene modelUrl={modelUrl} command={command} onModelLoaded={handleModelLoaded} />
            </SceneErrorBoundary>
            <div className="fashion3d-view-chip"><span /> MODEL VIEW</div>
            <div className="fashion3d-camera-tools" aria-label="Camera controls">
              <div className="camera-tool-group"><button type="button" aria-label="Zoom in" title="Zoom in" onClick={() => issue({ type: 'zoom', direction: 1 })}><ZoomIn size={17} /></button><button type="button" aria-label="Zoom out" title="Zoom out" onClick={() => issue({ type: 'zoom', direction: -1 })}><ZoomOut size={17} /></button></div>
              <span className="camera-tools-rule" />
              <div className="camera-tool-group"><ViewButton label="Front" view="front" onChoose={(view) => issue({ type: 'view', view })} /><ViewButton label="Side" view="right" onChoose={(view) => issue({ type: 'view', view })} /><ViewButton label="Back" view="back" onChoose={(view) => issue({ type: 'view', view })} /></div>
            </div>
            <div className="fashion3d-drag-hint">DRAG TO ROTATE - SCROLL TO ZOOM</div>
          </div>
        </div>
        <aside className="fashion3d-details">
          <div className="phase-number">01 <span> / 08</span></div>
          <span className="fashion3d-eyebrow">YOUR AVATAR</span>
          <h2>{audienceLabel} model</h2>
          <p className="fashion3d-description">The first fitting-room phase sets up your real 3D avatar and camera controls. Clothing try-on arrives in Phase 2.</p>
          <div className="avatar-status"><span className="avatar-status-dot" /><div><strong>{modelLoaded ? `${audienceLabel} avatar loaded` : 'Waiting for model file'}</strong><small>{modelLoaded ? '3D preview is ready' : 'GLB / GLTF avatar - ready to load'}</small></div></div>
          <div className="fashion3d-specs"><div><span>MODEL</span><strong>{audienceLabel} avatar</strong></div><div><span>FORMAT</span><strong>.GLB or .GLTF</strong></div><div><span>ROTATION</span><strong>360 degrees - mouse drag</strong></div></div>
          <div className="fashion3d-note"><span>MODEL FILE LOCATION</span><code>public/models/{modelFileName}</code><p>The viewer frames the model automatically. Drag to rotate and inspect it from every angle.</p></div>
        </aside>
      </section>
      <footer className="fashion3d-footer"><span>VIRTUAL ATELIER <b>-</b> PHASE 1</span><span>{audienceLabel.toUpperCase()} AVATAR VIEWER</span></footer>
    </main>
  );
}

function ViewButton({ label, view, onChoose }: { label: string; view: CameraView; onChoose: (view: CameraView) => void }) {
  return <button type="button" className="camera-view-button" aria-label={`${label} camera view`} onClick={() => onChoose(view)}>{label}</button>;
}
