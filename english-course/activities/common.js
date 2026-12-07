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
    ds.forEach(function(m){
      var A=m.audioFolder||"",I=m.imageFolder||"";
      (m.phrases||[]).forEach(function(p){
        if(!p||!p.text)return;
        D.phrases.push({text:p.text,es:p.es||"",who:p.who||"",src:file(A,p.audio,".mp3"),
          alt:p.alt||[],build:p.build===true,extra:p.extra||[]});
      });
      (m.words||[]).forEach(function(w){
        if(!w||!w.word)return;
        D.words.push({text:w.word,es:w.es||"",group:w.group||"",img:file(I,w.image,".png"),
          src:file(A,w.audio,".mp3"),emoji:w.emoji||"",alt:w.alt||[]});
      });
    });
    // everything the page needs
    D.pool=function(def){
      var o=(only==="phrases"||only==="words"||only==="all")?only:def;
      var out=[];
      if(o!=="words")D.phrases.forEach(function(p){out.push({text:p.text,es:p.es,who:p.who,src:p.src,alt:p.alt})});
      if(o!=="phrases")D.words.forEach(function(w){out.push({text:w.text,es:w.es,who:"",src:w.src,alt:w.alt})});
      return out;
    };
    D.pairs=function(){
      var g={},order=[];
      D.words.forEach(function(w){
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
        out.push({a:card(a),b:card(b)});
      });
      return out;
    };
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
