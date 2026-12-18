/* Shared helper for all activities.
   Reads the settings from the page link and loads the course + module data files.
   Link settings:  ?course=beginners-1  &module=1  or  &module=1,2,3   &count=8   &only=phrases|words|all   &lang=en|es
   You do not need to edit this file. */
(function(){
  var ROOT="/english-course/";
  var q=new URLSearchParams(location.search);
  var course=(q.get("course")||"beginners-1").replace(/[^a-zA-Z0-9_-]/g,"");
  var mods=(q.get("module")||q.get("modules")||"1").split(",").map(function(s){return s.trim()}).filter(Boolean);
  var count=parseInt(q.get("count"),10)||0;
  var only=(q.get("only")||"").toLowerCase();
  var setP=(q.get("set")||"").trim();
  var review=q.get("review")==="1";
  var paramLang=(q.get("lang")||"").toLowerCase();

  var hide=document.createElement("style");
  hide.textContent="body{visibility:hidden}";
  document.head.appendChild(hide);
  function unhide(){if(hide.parentNode)hide.parentNode.removeChild(hide)}

  function box(html){
    document.body.innerHTML='<div style="font:15px/1.5 system-ui,sans-serif;max-width:560px;margin:20px auto;padding:18px 20px;'+
      'background:#fbeaea;border:1.5px solid #d23f3f;border-radius:12px;color:#2a2a24">'+html+'</div>';
    unhide();
  }
  function esc(s){return String(s).replace(/[&<>"]/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]})}

  function pad(m){return /^\d+$/.test(m)?("0"+m).slice(-2):m}
  function modUrl(m){return ROOT+course+"/module-"+pad(m)+".json"}
  function getJson(url,optional){
    return fetch(url,{cache:"no-cache"}).then(function(r){
      if(!r.ok){
        if(optional)return {};
        throw new Error("NOTFOUND|"+url);
      }
      return r.text();
    }).then(function(t){
      if(typeof t!=="string")return t;
      try{return JSON.parse(t)}catch(e){throw new Error("BAD|"+url+"|"+e.message)}
    });
  }
  function file(base,name,defExt){
    if(!name)return "";
    name=String(name).trim();
    if(!name)return "";
    if(!/\.[a-z0-9]+$/i.test(name))name+=defExt;
    if(/^(\/|https?:)/i.test(name))return name;
    base=base||"";
    if(base&&base.charAt(base.length-1)!=="/")base+="/";
    return base+name;
  }
  function shuffle(a){for(var i=a.length-1;i>0;i--){var j=Math.floor(Math.random()*(i+1)),x=a[i];a[i]=a[j];a[j]=x}return a}

  function build(cs,ds){
    var D={course:course,modules:mods,count:count,only:only,
      spanish:cs.spanishButton!==false,
      defaultLang:cs.defaultLang==="es"?"es":"en",
      phrases:[],words:[]};
    function strs(x){return (x instanceof Array)?x.map(String):[]}
    ds.forEach(function(m){
      var A=m.audioFolder||"",I=m.imageFolder||"";
      (m.phrases||[]).forEach(function(p){
        if(!p||!p.text)return;
        D.phrases.push({text:p.text,es:p.es||"",who:p.who||"",src:file(A,p.audio,".mp3"),
          alt:p.alt||[],build:(p.build===true||typeof p.build==="string"),buildText:(typeof p.build==="string"?p.build:""),extra:p.extra||[],
          skip:(p.skip instanceof Array)?p.skip:[],set:String(p.set||""),sets:strs(p.sets),main:strs(p.main)});
      });
      (m.words||[]).forEach(function(w){
        if(!w||!w.word)return;
        D.words.push({text:w.word,es:w.es||"",group:w.group||"",img:file(I,w.image,".png"),
          src:file(A,w.audio,".mp3"),emoji:w.emoji||"",alt:w.alt||[],memory:w.memory||"",pairImg:file(I,w.pairImage,".png"),pairSrc:file(A,w.pairAudio,".mp3"),set:String(w.set||""),sets:strs(w.sets),main:strs(w.main),skip:(w.skip instanceof Array)?w.skip:[]});
      });
    });
    // "set": a module can hold several sets of words/phrases; the link  set=NAME  shows only that set (items without a set always show)
    // "sets": ["default","1","2"] = the item belongs ONLY to those sets. "default" = the normal view (a link without set=).
    // "main": ["1"] = in set 1 this word is a main word (it comes first in the rounds; the others are added at random).
    function inSet(x){
      if(x.sets.length)return setP?x.sets.indexOf(setP)>-1:x.sets.indexOf("default")>-1;
      return !setP||!x.set||x.set===setP;
    }
    D.phrases=D.phrases.filter(inSet);
    D.words=D.words.filter(inSet);
    if(setP){
      // main words first (the rest keeps the order of the list)
      var mn=D.words.filter(function(w){return w.main.indexOf(setP)>-1}),ot=D.words.filter(function(w){return w.main.indexOf(setP)<0});
      D.words=mn.concat(ot);
    }
    function isMain(w){return !!(setP&&w.main.indexOf(setP)>-1)}
    D.review=review;
    if(review){
      // tell review.html how tall this page is, so that the box has no empty space below
      var lastH=0;
      function sendH(){
        var b=document.body,cs=getComputedStyle(b);
        var h=Math.ceil(b.getBoundingClientRect().height+parseFloat(cs.marginTop)+parseFloat(cs.marginBottom));
        if(h&&Math.abs(h-lastH)>1){lastH=h;D.notify({ec:"height",h:h})}
      }
      setInterval(sendH,300);
    }
    D.notify=function(type){try{if(window.parent&&window.parent!==window)window.parent.postMessage(typeof type==="string"?{ec:type}:type,"*")}catch(e){}};
    // everything the page needs
    // the name of this page, for example "flashcards" (used by the "skip" setting of a word)
    D.page=(location.pathname.split("/").pop()||"").replace(/\.html$/i,"");
    D.usable=function(w){
      if(setP&&w.sets&&w.sets.indexOf(setP)>-1)return true;   // inside a named set, "skip" is not used
      return w.skip.indexOf(D.page)<0;
    };
    D.pool=function(def){
      var o=(only==="phrases"||only==="words"||only==="all")?only:def;
      var out=[];
      if(o!=="words")D.phrases.filter(D.usable).forEach(function(p){out.push({text:p.text,es:p.es,who:p.who,src:p.src,alt:p.alt})});
      if(o!=="phrases")D.words.filter(D.usable).forEach(function(w){out.push({text:w.text,es:w.es,who:"",src:w.src,alt:w.alt})});
      return out;
    };
    D.pairs=function(){
      var g={},order=[];
      var sounds=[];
      D.words.filter(D.usable).forEach(function(w){
        // "memory":"sound" = a picture card that is matched with a sound card (plays the audio)
        // "pairImage": a ready-made picture card (for example a card with the written word) that is matched with the picture
        if(w.pairImg&&(w.img||w.emoji)){
          sounds.push({main:isMain(w),a:{say:w.text,emoji:w.emoji,img:w.img,audio:w.src},b:{say:w.text,emoji:"",img:w.pairImg,audio:w.pairSrc||w.src}});
          return;
        }
        // "memory":"word" = a picture card matched with a card that shows the English word (same audio on both)
        if(w.memory==="word"&&(w.img||w.emoji)){
          sounds.push({main:isMain(w),a:{say:w.text,emoji:w.emoji,img:w.img,audio:w.src},b:{say:w.text,text:w.text,emoji:"",img:"",audio:w.src}});
          return;
        }
        if(w.memory==="sound"&&(w.img||w.emoji)&&w.src){
          sounds.push({main:isMain(w),a:{say:w.text,emoji:w.emoji,img:w.img,audio:w.src},b:{say:w.text,emoji:"\ud83d\udd0a",img:"",audio:w.src}});
          return;
        }
        if(!w.group)return;
        if(!g[w.group]){g[w.group]=[];order.push(w.group)}
        g[w.group].push(w);
      });
      var out=[];
      order.forEach(function(k){
        var l=g[k];if(l.length<2)return;
        var a=l[0],b=l[1];
        if(!(a.img||a.emoji)||!(b.img||b.emoji))return;
        function card(w){return {say:w.text,emoji:w.emoji,img:w.img,audio:w.src}}
        out.push({main:isMain(a),a:card(a),b:card(b)});
      });
      return out.concat(sounds);
    };
    // Rounds for the Memory game: link setting  rounds=3,5,8  or  "memoryRounds": [3,5,8]  in the module file
    D.rounds=[];
    var rl=q.get("rounds");
    if(rl)D.rounds=rl.split(",").map(function(x){return parseInt(x,10)}).filter(function(x){return x>0});
    else ds.forEach(function(m){
      if(D.rounds.length)return;
      var mr=m.memoryRounds;
      if(mr&&!(mr instanceof Array))mr=mr[setP]||mr["default"];
      if(mr instanceof Array)D.rounds=mr.map(Number).filter(function(x){return x>0});
    });
    D.pick=function(list,n){
      if(!n||n>=list.length)return list;
      var idx=shuffle(list.map(function(_,i){return i})).slice(0,n).sort(function(a,b){return a-b});
      return idx.map(function(i){return list[i]});
    };
    D.initLang=function(def){
      if(!D.spanish)return "en";
      if(paramLang==="en"||paramLang==="es")return paramLang;
      try{var s=localStorage.getItem("ec-lang");if(s==="en"||s==="es")return s}catch(e){}
      return def;
    };
    D.saveLang=function(l){try{localStorage.setItem("ec-lang",l)}catch(e){}};
    D.empty=function(what){
      D.notify("empty");
      box("<b>Nothing to show yet.</b><br>"+esc(what)+"<br><br><small>Teacher note: open the module file ("+esc(mods.map(modUrl).join(", "))+
        ") and fill in the missing information, or open the check page to see what is missing.</small>");
    };
    if(!D.spanish){
      var s=document.createElement("style");s.textContent=".langbar{display:none!important}";document.head.appendChild(s);
    }
    return D;
  }

  window.EC={
    ready:function(cb){
      getJson(ROOT+course+"/course.json",true).then(function(cs){
        return Promise.all(mods.map(function(m){return getJson(modUrl(m))})).then(function(ds){return build(cs,ds)});
      }).then(function(D){
        try{cb(D)}finally{unhide()}
      }).catch(function(e){
        var p=String(e.message||e).split("|");
        if(p[0]==="NOTFOUND")box("<b>This activity can't find its content.</b><br>The file <code>"+esc(p[1])+"</code> does not exist.<br><br><small>Teacher note: check the module number in the link (for example <code>module=2</code>) and that the file is uploaded to GitHub.</small>");
        else if(p[0]==="BAD")box("<b>This activity can't read its content.</b><br>The file <code>"+esc(p[1])+"</code> has a typo.<br><br><small>Teacher note: "+esc(p[2]||"")+"<br>Usually it is a missing comma, a missing quotation mark, or an extra comma at the end of a list.</small>");
        else box("<b>Something went wrong.</b><br><small>"+esc(p.join(" "))+"</small>");
        if(window.console)console.error(e);
      });
    }
  };
})();
