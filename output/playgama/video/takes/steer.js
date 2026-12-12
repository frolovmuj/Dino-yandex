const {session,view}=window.__dinoDebug, stage=window.__filmStage;
if (!window.__filmStaged && stage && session.level.id===stage.id && !session.loading && session.state.phase==='ready') {
  session.progress.selectedSkinId=stage.skin;
  document.querySelector('#start').click();
  session.state.z=stage.z;session.state.x=session.level.course.center(stage.z)+stage.offset;
  session.state.vz=0;session.state.vx=0;session.state.elapsed=0;
  session.state.respawnZ=session.level.course.definition.startZ;
  view.resetRun();document.querySelector('#toast').classList.remove('visible');
  window.__filmStaged=true;
}
if(window.__filmStaged) {
  document.querySelector('#game').dispatchEvent(new PointerEvent('pointermove',{pointerType:'mouse',clientX:innerWidth/2+Math.sin(t*0.7)*70,clientY:innerHeight*0.38,bubbles:true}));
  window.dispatchEvent(new KeyboardEvent('keydown',{code:'Space',key:' ',bubbles:true}));
}
