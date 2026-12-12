(async () => {
  const {setLanguage,localizeDocument}=await import('/src/i18n.ts'); setLanguage('en'); localizeDocument();
  window.__filmStage={id:'desert',z:130,offset:-2.5,skin:'default'};
})();
