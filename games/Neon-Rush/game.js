/* NEON RUSH - compact Three.js arcade racer */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const data = window.GAME_DATA;
  const saved = loadSave();
  let credits = saved.credits ?? 1500;
  let owned = saved.owned ?? ["pulse"];
  let selected = saved.selected ?? "pulse";
  let careerWins = saved.wins ?? 0;
  let carIndex = Math.max(0,data.cars.findIndex(c=>c.id===selected));
  let scene,camera,renderer,clock,player,roadGroup,worldGroup;
  let cars=[], keys={}, gameState="menu", raceTime=0, countdown=0, raceStart=false;
  let nitro=100, speed=0, steer=0, driftScore=0, lastFrame=0, currentLap=1;
  let playerProgress=0, trackLength=0, checkpointIndex=0, raceFinished=false;
  let opponentProgress=[], trackCurve, roadSegments=[], playerVisual;
  let touchMode=("ontouchstart" in window) || navigator.maxTouchPoints>0;

  function loadSave(){try{return JSON.parse(localStorage.getItem("neonRushSave")||"{}")}catch(e){return {}}}
  function save(){localStorage.setItem("neonRushSave",JSON.stringify({credits,owned,selected,wins:careerWins}))}
  function show(id){$(id).classList.remove("hidden")}
  function hide(id){$(id).classList.add("hidden")}
  function fmt(t){let m=Math.floor(t/60),s=(t%60).toFixed(2).padStart(5,"0");return String(m).padStart(2,"0")+":"+s}
  function ordinal(n){return n===1?"1ST":n===2?"2ND":n===3?"3RD":n+"TH"}
  function currentCar(){return data.cars.find(c=>c.id===selected)||data.cars[0]}
  function updateCredits(){ $("credits-label").textContent="CREDITS: "+credits.toLocaleString(); }
  function init3D(){
    if(renderer)return;
    scene=new THREE.Scene();scene.background=new THREE.Color(0x070b19);scene.fog=new THREE.FogExp2(0x070b19,.0028);
    camera=new THREE.PerspectiveCamera(65,innerWidth/innerHeight,.1,1200);
    renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:"high-performance"});
    renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;
    $("game").appendChild(renderer.domElement);
    clock=new THREE.Clock();
    scene.add(new THREE.HemisphereLight(0x9bbdff,0x111122,1.5));
    const sun=new THREE.DirectionalLight(0x9edfff,1.1);sun.position.set(80,130,50);scene.add(sun);
    worldGroup=new THREE.Group();scene.add(worldGroup);
    buildWorld();buildTrack();buildPlayer();buildOpponents();
    window.addEventListener("resize",onResize);
    renderer.setAnimationLoop(animate);
  }
  function onResize(){if(!camera||!renderer)return;camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);renderer.setPixelRatio(Math.min(devicePixelRatio,1.5))}
  function buildWorld(){
    const ground=new THREE.Mesh(new THREE.PlaneGeometry(1000,1000),new THREE.MeshStandardMaterial({color:0x0b1225,roughness:1}));
    ground.rotation.x=-Math.PI/2;ground.position.y=-.8;worldGroup.add(ground);
    const grid=new THREE.GridHelper(900,90,0x17415c,0x10243b);grid.position.y=-.76;worldGroup.add(grid);
    // Decorative skyline and neon towers
    for(let i=0;i<90;i++){
      const a=i*2.399, r=210+(i%7)*17, x=Math.cos(a)*r,z=Math.sin(a)*r;
      const h=12+(i*17%48),w=7+(i%4)*2;
      const mat=new THREE.MeshStandardMaterial({color:i%3===0?0x172849:0x111a31,emissive:i%4===0?0x082c55:0x000000,roughness:.8});
      const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,w),mat);b.position.set(x,h/2-0.8,z);worldGroup.add(b);
      if(i%2===0){const line=new THREE.Mesh(new THREE.BoxGeometry(w+.2,.25,.25),new THREE.MeshBasicMaterial({color:i%4===0?0x20dfff:0xb32bff}));line.position.set(x,h*.7,z+w/2+.2);worldGroup.add(line)}
    }
    // distant glowing horizon
    const ring=new THREE.Mesh(new THREE.TorusGeometry(290,.8,6,100),new THREE.MeshBasicMaterial({color:0x173e70}));ring.rotation.x=Math.PI/2;ring.position.y=1;worldGroup.add(ring);
  }
  function buildTrack(){
    roadGroup=new THREE.Group();scene.add(roadGroup);
    const pts=data.track.points.map(p=>new THREE.Vector3(p[0],0,p[1]));
    trackCurve=new THREE.CatmullRomCurve3(pts,true,"catmullrom",.18);
    const divisions=600;trackLength=trackCurve.getLength();
    const roadMat=new THREE.MeshStandardMaterial({color:0x171d2b,roughness:.9});
    const edgeMat=new THREE.MeshBasicMaterial({color:0x18dfff});
    const pinkMat=new THREE.MeshBasicMaterial({color:0xff35b8});
    for(let i=0;i<divisions;i++){
      const t=i/divisions,p=trackCurve.getPointAt(t),tangent=trackCurve.getTangentAt(t);
      const angle=Math.atan2(tangent.x,tangent.z);
      const seg=new THREE.Mesh(new THREE.BoxGeometry(15,.22,trackLength/divisions+0.2),roadMat);
      seg.position.set(p.x,.05,p.z);seg.rotation.y=angle;roadGroup.add(seg);
      const left=new THREE.Mesh(new THREE.BoxGeometry(.42,.38,trackLength/divisions+.3),edgeMat);
      const right=new THREE.Mesh(new THREE.BoxGeometry(.42,.38,trackLength/divisions+.3),pinkMat);
      const nx=Math.cos(angle),nz=-Math.sin(angle);
      left.position.set(p.x+nx*7.3,.22,p.z+nz*7.3);left.rotation.y=angle;roadGroup.add(left);
      right.position.set(p.x-nx*7.3,.22,p.z-nz*7.3);right.rotation.y=angle;roadGroup.add(right);
      if(i%20===0){
        const stripe=new THREE.Mesh(new THREE.BoxGeometry(.22,.04,2.2),new THREE.MeshBasicMaterial({color:0x75869c}));
        stripe.position.set(p.x,.19,p.z);stripe.rotation.y=angle;roadGroup.add(stripe);
      }
    }
    // start/finish line
    const start=trackCurve.getPointAt(0),tan=trackCurve.getTangentAt(0),ang=Math.atan2(tan.x,tan.z);
    const finish=new THREE.Mesh(new THREE.BoxGeometry(15,.08,1.5),new THREE.MeshBasicMaterial({color:0xffffff}));
    finish.position.set(start.x,.23,start.z);finish.rotation.y=ang;roadGroup.add(finish);
    for(let i=0;i<15;i++){
      const light=new THREE.Mesh(new THREE.BoxGeometry(.8,.4,.8),new THREE.MeshBasicMaterial({color:i%2?0x22e6ff:0xff36b8}));
      const p=trackCurve.getPointAt((i/15));light.position.set(p.x,1.2,p.z);roadGroup.add(light);
    }
  }
  function makeCar(color,scale=1){
    const g=new THREE.Group();
    const bodyMat=new THREE.MeshStandardMaterial({color,metalness:.65,roughness:.28});
    const dark=new THREE.MeshStandardMaterial({color:0x090e1b,metalness:.3,roughness:.4});
    const glass=new THREE.MeshStandardMaterial({color:0x142e48,metalness:.7,roughness:.15});
    const body=new THREE.Mesh(new THREE.BoxGeometry(2.25,.65,4.5),bodyMat);body.position.y=.8;g.add(body);
    const hood=new THREE.Mesh(new THREE.BoxGeometry(2.15,.24,1.2),bodyMat);hood.position.set(0,1.05,-1.25);g.add(hood);
    const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.65,.72,1.9),glass);cabin.position.set(0,1.45,.25);g.add(cabin);
    const roof=new THREE.Mesh(new THREE.BoxGeometry(1.68,.12,1.45),dark);roof.position.set(0,1.84,.28);g.add(roof);
    for(const x of [-1,1])for(const z of [-1.45,1.45]){
      const wheel=new THREE.Mesh(new THREE.CylinderGeometry(.43,.43,.28,10),dark);wheel.rotation.z=Math.PI/2;wheel.position.set(x*1.12,.48,z);g.add(wheel);
    }
    const lightMat=new THREE.MeshBasicMaterial({color:0x8af5ff});
    for(const x of [-.72,.72]){const l=new THREE.Mesh(new THREE.BoxGeometry(.42,.13,.08),lightMat);l.position.set(x,.85,-2.28);g.add(l)}
    const tailMat=new THREE.MeshBasicMaterial({color:0xff164f});
    for(const x of [-.72,.72]){const l=new THREE.Mesh(new THREE.BoxGeometry(.45,.14,.08),tailMat);l.position.set(x,.86,2.28);g.add(l)}
    const under=new THREE.Mesh(new THREE.BoxGeometry(1.9,.05,3.5),new THREE.MeshBasicMaterial({color,transparent:true,opacity:.7}));under.position.y=.2;g.add(under);
    g.scale.setScalar(scale);return g;
  }
  function buildPlayer(){player=makeCar(currentCar().color,1);scene.add(player);playerVisual=player;placePlayer(0)}
  function placePlayer(t){const p=trackCurve.getPointAt(t%1),tan=trackCurve.getTangentAt(t%1);player.position.set(p.x,.05,p.z);player.rotation.y=Math.atan2(tan.x,tan.z)}
  function buildOpponents(){
    cars.forEach(c=>scene.remove(c.mesh));cars=[];
    const colors=[0xff365e,0xb34bff,0xffc247,0x8dff42,0xe9f2ff];
    for(let i=0;i<data.opponents;i++){const mesh=makeCar(colors[i%colors.length],.96);scene.add(mesh);cars.push({mesh,progress:(1-(i+1)*.012)%1,speed:0.42+Math.random()*.07,skill:.88+Math.random()*.19,name:["NOVA","HEX","KAI","ZERO","VEX"][i]})}
  }
  function resetRace(){
    speed=0;steer=0;nitro=100;raceTime=0;countdown=3.2;raceStart=false;raceFinished=false;currentLap=1;playerProgress=0;checkpointIndex=0;driftScore=0;
    cars.forEach((c,i)=>{c.progress=(1-(i+1)*.009)%1;c.speed=.39+Math.random()*.08});
    placePlayer(0);updateHUD();
    $("race-message").style.opacity=1;$("race-message").textContent="3";
  }
  function startRace(career=false){
    init3D();hide("menu");hide("garage-screen");hide("results-screen");hide("pause-screen");show("hud");
    if(touchMode)show("touch-controls");else hide("touch-controls");
    $("track-name").textContent=data.track.name;gameState="race";resetRace();
    if(career) $("track-name").textContent="CAREER • "+data.track.name;
  }
  function pause(){if(gameState!=="race")return;gameState="paused";show("pause-screen")}
  function resume(){hide("pause-screen");gameState="race";clock.getDelta()}
  function finishRace(){
    if(raceFinished)return;raceFinished=true;gameState="results";hide("hud");hide("touch-controls");show("results-screen");
    const position=1+cars.filter(c=>c.progress>playerProgress).length;
    const reward=[1000,700,450,300,250,200][Math.min(position-1,5)];
    credits+=reward;if(position===1)careerWins++;save();updateCredits();
    $("result-title").textContent=position===1?"VICTORY":"RACE COMPLETE";
    $("result-place").textContent=ordinal(position);$("result-time").textContent=fmt(raceTime);$("result-reward").textContent="+"+reward.toLocaleString()+" CR";
  }
  function updateHUD(){
    const position=1+cars.filter(c=>c.progress>playerProgress).length;
    $("position").innerHTML=position+'<span>/6</span>';$("lap").innerHTML=currentLap+'<span>/'+data.laps+'</span>';
    $("speed").textContent=String(Math.round(speed)).padStart(3,"0");$("gear").textContent=Math.max(1,Math.min(6,Math.floor(speed/34)+1));
    $("timer").textContent=fmt(raceTime);$("nitro-fill").style.width=nitro+"%";
  }
  function animate(){
    if(!renderer)return;
    const dt=Math.min(clock.getDelta(),.04);
    if(gameState==="race")updateRace(dt);
    // camera follows player's rear and looks ahead
    if(player){
      const forward=new THREE.Vector3(Math.sin(player.rotation.y),0,Math.cos(player.rotation.y));
      const desired=player.position.clone().add(forward.clone().multiplyScalar(-13)).add(new THREE.Vector3(0,7,0));
      camera.position.lerp(desired,.09);const look=player.position.clone().add(forward.clone().multiplyScalar(9)).add(new THREE.Vector3(0,1.5,0));camera.lookAt(look);
    }
    renderer.render(scene,camera);
  }
  function updateRace(dt){
    if(countdown>0){countdown-=dt;$("race-message").textContent=countdown>2?"3":countdown>1?"2":countdown>.15?"1":"GO!";if(countdown<=0){raceStart=true;$("race-message").style.opacity=0}return}
    raceTime+=dt;
    const car=currentCar(),max=car.maxSpeed;
    const accel=keys.w||keys.arrowup,brake=keys.s||keys.arrowdown,left=keys.a||keys.arrowleft,right=keys.d||keys.arrowright;
    const drifting=keys[" "],boost=keys.shift&&nitro>0&&speed>20;
    if(accel)speed+=car.accel*dt;else speed-=9*dt;
    if(brake)speed-=48*dt;
    if(boost){speed+=car.accel*1.45*dt;nitro=Math.max(0,nitro-27*dt)}
    else if(!drifting)nitro=Math.min(100,nitro+5*dt);
    speed=THREE.MathUtils.clamp(speed,-20,max*(boost?1.23:1));
    const steerInput=(right?1:0)-(left?1:0);
    const speedFactor=.25+Math.min(speed,160)/160;
    steer+=(steerInput-steer)*Math.min(1,dt*7);
    const lateral=steer*car.handling*speedFactor*(drifting?1.65:1);
    const old=trackCurve.getPointAt(playerProgress%1);
    const tangent=trackCurve.getTangentAt(playerProgress%1);
    const forwardAngle=Math.atan2(tangent.x,tangent.z);
    player.rotation.y+=lateral*dt*(drifting?1.8:1.05);
    if(speed>0){
      const distance=(speed/3.6)*dt;
      playerProgress=(playerProgress+distance/trackLength)%1;
      const center=trackCurve.getPointAt(playerProgress);
      const tan=trackCurve.getTangentAt(playerProgress);
      const side=new THREE.Vector3(tan.z,0,-tan.x);
      const offset=steer* (drifting?5.5:2.5) * Math.min(1,speed/90);
      player.position.set(center.x+side.x*offset,.05,center.z+side.z*offset);
      const targetYaw=Math.atan2(tan.x,tan.z)+steer*(drifting?.38:.12);
      player.rotation.y=THREE.MathUtils.lerpAngle(player.rotation.y,targetYaw,dt*(drifting?2.4:5.5));
      if(drifting&&Math.abs(steer)>.15&&speed>35){driftScore+=Math.abs(steer)*speed*dt*.08;nitro=Math.min(100,nitro+Math.abs(steer)*speed*dt*.025)}
    } else {player.rotation.y+=lateral*dt*.4}
    // lap tracking by crossing the progress wrap
    if(playerProgress<.02&&old&&raceTime>2){if(!player._lastProgress||player._lastProgress>.9){currentLap++;if(currentLap>data.laps){finishRace();return}}}
    player._lastProgress=playerProgress;
    // AI advances at individual pace; subtle speed variation
    cars.forEach((c,i)=>{
      const target=.40+(i%3)*.025;
      c.speed+=(target-c.speed)*dt*.18;
      c.progress=(c.progress+c.speed*dt/Math.max(trackLength/45,1))%1;
      const p=trackCurve.getPointAt(c.progress),t=trackCurve.getTangentAt(c.progress);
      c.mesh.position.set(p.x,.05,p.z);c.mesh.rotation.y=Math.atan2(t.x,t.z);
    });
    // simple visual nitro glow
    player.children[player.children.length-1].material.opacity=boost?.95:.45;
    updateHUD();
  }
  function openGarage(){hide("menu");show("garage-screen");gameState="garage";renderGarage()}
  function renderGarage(){
    const c=data.cars[carIndex];$("garage-car").textContent=c.name;$("garage-desc").textContent=c.desc;
    $("car-stats").innerHTML=[["TOP SPEED",c.maxSpeed+" KM/H"],["ACCELERATION",c.accel],["HANDLING",c.handling.toFixed(1)]].map(x=>'<div class="stat"><small>'+x[0]+'</small><b>'+x[1]+'</b></div>').join("");
    const isOwned=owned.includes(c.id);$("car-price").textContent=isOwned?(selected===c.id?"CURRENTLY SELECTED":"OWNED"):"PRICE: "+c.price.toLocaleString()+" CR";
    $("select-car").disabled=!isOwned;$("select-car").style.opacity=isOwned?1:.4;
    $("buy-car").textContent=isOwned?"OWNED":"BUY CAR";$("buy-car").disabled=isOwned||credits<c.price;
    $("buy-car").style.opacity=(isOwned||credits<c.price)?.45:1;
    if(player){scene.remove(player);player=makeCar(c.color);scene.add(player);placePlayer(0)}
  }
  $("quick-race").onclick=()=>startRace(false);
  $("career").onclick=()=>startRace(true);
  $("garage").onclick=openGarage;
  $("prev-car").onclick=()=>{carIndex=(carIndex+data.cars.length-1)%data.cars.length;renderGarage()};
  $("next-car").onclick=()=>{carIndex=(carIndex+1)%data.cars.length;renderGarage()};
  $("select-car").onclick=()=>{selected=data.cars[carIndex].id;save();renderGarage();updateCredits()};
  $("buy-car").onclick=()=>{const c=data.cars[carIndex];if(!owned.includes(c.id)&&credits>=c.price){credits-=c.price;owned.push(c.id);selected=c.id;save();updateCredits();renderGarage()}};
  $("back-menu").onclick=()=>{hide("garage-screen");show("menu");gameState="menu";updateCredits()};
  $("resume").onclick=resume;$("restart").onclick=()=>startRace(false);
  $("quit").onclick=()=>{hide("pause-screen");hide("hud");show("menu");gameState="menu";speed=0;updateCredits()};
  $("race-again").onclick=()=>startRace(false);
  $("results-menu").onclick=()=>{hide("results-screen");show("menu");gameState="menu";updateCredits()};
  window.addEventListener("keydown",e=>{
    const k=e.key.toLowerCase();keys[k]=true;
    if(["arrowup","arrowdown","arrowleft","arrowright"," "].includes(k))e.preventDefault();
    if(k==="escape"){if(gameState==="race")pause();else if(gameState==="paused")resume()}
  });
  window.addEventListener("keyup",e=>keys[e.key.toLowerCase()]=false);
  document.querySelectorAll("[data-key]").forEach(btn=>{
    const k=btn.dataset.key;
    const down=e=>{e.preventDefault();keys[k]=true},up=e=>{e.preventDefault();keys[k]=false};
    btn.addEventListener("pointerdown",down);btn.addEventListener("pointerup",up);btn.addEventListener("pointerleave",up);btn.addEventListener("pointercancel",up);
  });
  updateCredits();
  // Render the 3D scene behind the menu, but keep gameplay idle.
  init3D();
  gameState="menu";
})();