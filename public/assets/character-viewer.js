window.WH = {WebP:{getImageExtension:()=>".webp"},Webp:{getImageExtension:()=>".webp"},debug:()=>{}, warn:console.warn, error:console.error, log:console.log};
(() => {
  const config = JSON.parse(document.currentScript.dataset.model);
  const stage = document.getElementById('viewer');
  window.addEventListener('message',({source,data})=>{
    if(source!==parent || data?.type!=='solstice-viewport')return;
    const {width,height}=data;
    if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return;
    stage.style.maxWidth=width+'px';
    stage.style.maxHeight=height+'px';
  });
  function fail() {
    stage.textContent='Wowhead viewer unavailable';
  }
  try {
    jQuery(document).ajaxError((_,xhr,req)=>{
      if (req.url.includes('/meta/character/')) fail();
    });
    new ZamModelViewer({
      type:2, container: jQuery(stage), aspect:innerWidth/innerHeight,
      contentPath:new URL('/modelviewer/v2/classicplus/',document.baseURI).href,
      dataEnv:'classicplus', env:'classicplus', gameDataEnv:'classicplus',
      hd:false, models:{id:config.id,type:16}, items:config.items
    });
  } catch(error) { console.error(error); fail(); }
})();
