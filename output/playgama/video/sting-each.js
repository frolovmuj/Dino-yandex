for(const animation of document.getAnimations()){animation.pause();animation.currentTime=Math.max(0,t*1000);}
