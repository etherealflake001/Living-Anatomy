'use client';
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FilesetResolver, HandLandmarker, FaceLandmarker } from '@mediapipe/tasks-vision';

const WASM = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.5.0/wasm';
const MODELS = 'https://storage.googleapis.com/mediapipe-models';
type Overlay = { object: THREE.Group; baseScale: number; box: THREE.Vector3 };

export default function Studio() {
  const video = useRef<HTMLVideoElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false);
  const [front, setFront] = useState(true);
  const [anatomy, setAnatomy] = useState<'bones'|'hand'|'both'>('bones');
  const [showSkull, setShowSkull] = useState(true);
  const [status, setStatus] = useState('Start the camera to begin live anatomical tracking.');

  useEffect(() => {
    if (!on || !stage.current || !video.current) return;
    let stopped = false, raf = 0, last = -1;
    let stream: MediaStream | undefined, hand: HandLandmarker | undefined, face: FaceLandmarker | undefined;
    const el = stage.current;
    const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    el.appendChild(renderer.domElement);
    renderer.domElement.className = 'absolute inset-0 w-full h-full pointer-events-none';
    const scene = new THREE.Scene();
    const camera = new THREE.OrthographicCamera(-1,1,1,-1,0.1,20); camera.position.z = 10;
    scene.add(new THREE.HemisphereLight(0xd9f7ff,0x25313a,2.2));
    const key = new THREE.DirectionalLight(0xffffff,2.4); key.position.set(1,2,4); scene.add(key);
    const handBones = new THREE.Group(), handSkin = new THREE.Group(), skull = new THREE.Group();
    scene.add(handBones,handSkin,skull);
    const overlays: Overlay[] = [];
    const loader = new GLTFLoader();
    const loadModel = async (url:string, target:THREE.Group, tint?:number) => {
      const gltf = await loader.loadAsync(url);
      const obj = gltf.scene;
      const box = new THREE.Box3().setFromObject(obj);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      obj.position.sub(center);
      const max = Math.max(size.x,size.y,size.z) || 1;
      obj.scale.setScalar(1/max);
      obj.traverse(o=>{
        const m=o as THREE.Mesh;
        if(m.isMesh){ m.frustumCulled=false; if(tint!==undefined){
          const mats=Array.isArray(m.material)?m.material:[m.material];
          mats.forEach(mat=>{ const mm=mat as THREE.MeshStandardMaterial; if(mm.color) mm.color.setHex(tint); if(mm.emissive) mm.emissive.setHex(tint); if(mm.emissiveIntensity!==undefined) mm.emissiveIntensity=.22; });
        }}
      });
      target.add(obj);
      overlays.push({object:target,baseScale:1,box:size});
      return gltf;
    };
    const resize=()=>{ const w=el.clientWidth||1,h=el.clientHeight||1; renderer.setSize(w,h,false); camera.left=-w/h;camera.right=w/h;camera.top=1;camera.bottom=-1;camera.updateProjectionMatrix(); };
    const ro=new ResizeObserver(resize); ro.observe(el); resize();
    const fit=(target:THREE.Group,x:number,y:number,w:number,h:number,angle:number,scale:number)=>{
      target.position.set(x,y,0); target.rotation.set(0,0,angle); target.scale.set(scale*w,scale*h,scale*Math.min(w,h));
    };
    const clean=()=>{ stream?.getTracks().forEach(t=>t.stop()); hand?.close(); face?.close(); renderer.dispose(); ro.disconnect(); renderer.domElement.remove(); };
    (async()=>{
      try {
        setStatus('Requesting camera…');
        stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:front?'user':'environment',width:{ideal:1280},height:{ideal:720}},audio:false});
        if(stopped)return clean();
        const v=video.current!; v.srcObject=stream; await v.play();
        setStatus('Loading anatomical models and tracking…');
        await Promise.all([
          loadModel('/models/hand-bones.glb',handBones,0xd7e8ed),
          loadModel('/models/rigged-hand.glb',handSkin),
          loadModel('/models/skull.glb',skull,0xe4e8df)
        ]);
        const files=await FilesetResolver.forVisionTasks(WASM);
        hand=await HandLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:`${MODELS}/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task`},runningMode:'VIDEO',numHands:2});
        face=await FaceLandmarker.createFromOptions(files,{baseOptions:{modelAssetPath:`${MODELS}/face_landmarker/face_landmarker/float16/1/face_landmarker.task`},runningMode:'VIDEO',numFaces:1});
        if(stopped)return clean();
        setStatus('Live tracking active');
        const tick=()=>{
          if(stopped)return;
          if(v.currentTime!==last && v.videoWidth){
            last=v.currentTime;
            const now=performance.now();
            const hands=hand!.detectForVideo(v,now).landmarks;
            const faces=face!.detectForVideo(v,now).faceLandmarks;
            const aspect=(el.clientWidth||1)/(el.clientHeight||1);
            const px=(x:number)=>((front?1-x:x)*2-1)*aspect;
            const py=(y:number)=>(1-y*2);
            handBones.visible=anatomy!=='hand'; handSkin.visible=anatomy!=='bones'; skull.visible=showSkull;
            [handBones,handSkin].forEach(g=>g.visible=false);
            hands.forEach((pts)=>{
              const wrist=pts[0], index=pts[5], middle=pts[9], pinky=pts[17];
              const cx=(wrist.x+index.x+pinky.x+middle.x)/4, cy=(wrist.y+index.y+pinky.y+middle.y)/4;
              const span=Math.hypot(index.x-pinky.x,index.y-pinky.y);
              const angle=Math.atan2(index.y-pinky.y,index.x-pinky.x);
              const x=px(cx),y=py(cy), width=Math.max(.07,span*2.8),height=width*1.22;
              const target=anatomy==='hand'?handSkin:handBones;
              target.visible=true; fit(target,x,y,width,height,front?-angle:angle,1.0);
              // The alternate layer can be enabled for a combined anatomical view.
              if(anatomy==='both'){ handBones.visible=true;handSkin.visible=true;fit(handSkin,x,y,width,height,front?-angle:angle,1.02); }
            });
            if(faces.length && showSkull){
              const p=faces[0], left=p[234],right=p[454],top=p[10],bottom=p[152];
              const cx=(left.x+right.x)/2,cy=(top.y+bottom.y)/2;
              const fw=Math.hypot(right.x-left.x,right.y-left.y),fh=Math.hypot(bottom.x-top.x,bottom.y-top.y);
              const eyeL=p[33],eyeR=p[263],angle=Math.atan2(eyeR.y-eyeL.y,eyeR.x-eyeL.x);
              fit(skull,px(cx),py(cy),fw*1.55,fh*1.45,front?-angle:angle,1.0);
            } else skull.visible=false;
          }
          renderer.render(scene,camera); raf=requestAnimationFrame(tick);
        }; tick();
      } catch(e){
        const err=e as Error; setStatus(err.name==='NotAllowedError'?'Camera permission was blocked. Allow camera access and try again.':`Unable to start tracking: ${err.message}`); setOn(false); clean();
      }
    })();
    return()=>{stopped=true;cancelAnimationFrame(raf);clean();};
  },[on,front,anatomy,showSkull]);

  return <section className="relative flex-1 min-h-0 bg-[#05090c] overflow-hidden">
    <div ref={stage} className="absolute inset-0 overflow-hidden">
      <video ref={video} playsInline muted className="absolute inset-0 h-full w-full object-cover" style={{transform:front?'scaleX(-1)':undefined}} />
      <div className="absolute inset-0 pointer-events-none opacity-30" style={{backgroundImage:'linear-gradient(rgba(111,211,224,.12) 1px,transparent 1px),linear-gradient(90deg,rgba(111,211,224,.12) 1px,transparent 1px)',backgroundSize:'44px 44px'}} />
      <div className="absolute top-4 left-4 right-4 flex justify-between text-[10px] tracking-[.22em] uppercase text-cyan-200/80 pointer-events-none"><span>Living Anatomy / Live Scan</span><span>● {on?'Tracking':'Standby'}</span></div>
      <div className="absolute top-12 left-4 text-[10px] leading-5 tracking-widest text-cyan-100/70 pointer-events-none">REAL-TIME LANDMARK<br/>ANATOMICAL OVERLAY<br/>LOCAL CAMERA FEED</div>
      <div className="absolute bottom-28 right-4 text-[10px] tracking-widest text-cyan-100/70 text-right pointer-events-none">HAND / FACE<br/>POSE ESTIMATION</div>
    </div>
    <div className="absolute bottom-3 left-3 right-3 flex flex-wrap gap-2 items-center bg-[#071116ed] border border-cyan-900/70 rounded-xl p-3 shadow-2xl">
      <button onClick={()=>setOn(v=>!v)} className="!border-cyan-500/70 !text-cyan-100">{on?'Stop scan':'Start live scan'}</button>
      <button onClick={()=>setFront(v=>!v)}>Switch camera</button>
      <button onClick={()=>setAnatomy(v=>v==='bones'?'hand':v==='hand'?'both':'bones')}>Hand: {anatomy==='bones'?'Bones':anatomy==='hand'?'Surface':'Combined'}</button>
      <button onClick={()=>setShowSkull(v=>!v)}>{showSkull?'Hide skull':'Show skull'}</button>
      <span role="status" className="text-xs text-cyan-100/70 w-full">{status}</span>
    </div>
  </section>;
}
