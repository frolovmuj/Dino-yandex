(async () => {
  const {setLanguage,localizeDocument}=await import('/src/i18n.ts'); setLanguage('en'); localizeDocument();
  window.__filmStage={id:'winter',z:694,offset:2,skin:'skin-3'};
  window.__dinoDebug.session.progress.levels.desert.completed=true;
  void window.__dinoDebug.session.selectLevel('winter');
})();
