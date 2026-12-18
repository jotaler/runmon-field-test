// 웹 앱(필드 테스트 화면)을 앱 안에서 그대로 쓰면서, 브라우저가 못 하는 일만 앱이 대신한다.
// - 위치: 달리기 중(maximumAge 0)에는 안드로이드 포그라운드 서비스로 화면이 꺼져도 기록
// - 음성 안내, 진동, 화면 켜 두기
export const BRIDGE_JS = `(function(){
  if (window.__RUNMON_APP) return; window.__RUNMON_APP = 1;
  var post = function(m){ window.ReactNativeWebView.postMessage(JSON.stringify(m)); };
  var W = {}, seq = 0;
  var geo = {
    watchPosition: function(ok, err, opt){ var i = ++seq; W[i] = {ok: ok, err: err}; post({t:'watch', id:i, run: !!(opt && opt.maximumAge === 0)}); return i; },
    clearWatch: function(i){ if (W[i]) { delete W[i]; post({t:'clear', id:i}); } },
    getCurrentPosition: function(ok, err){ var i = ++seq; W[i] = {ok: ok, err: err, once: true}; post({t:'watch', id:i, run:false}); }
  };
  try { Object.defineProperty(navigator, 'geolocation', {value: geo, configurable: true}); } catch(e) {}
  window.__rmPos = function(list){
    list.forEach(function(p){
      var pos = {coords:{latitude:p.lat, longitude:p.lng, accuracy:p.acc, altitude:null, altitudeAccuracy:null, heading:null, speed:null}, timestamp:p.t};
      Object.keys(W).forEach(function(k){ var w = W[k]; if (!w) return; try { w.ok(pos); } catch(e) {} if (w.once) geo.clearWatch(+k); });
    });
  };
  window.__rmErr = function(code, msg){ Object.keys(W).forEach(function(k){ var w = W[k]; if (w && w.err) try { w.err({code:code, message:msg}); } catch(e) {} }); };
  window.SpeechSynthesisUtterance = function(t){ this.text = t; this.lang = 'ko-KR'; this.rate = 1; };
  try { Object.defineProperty(window, 'speechSynthesis', {value: {speak: function(u){ post({t:'say', text:u.text, rate:u.rate}); }, cancel: function(){ post({t:'hush'}); }, getVoices: function(){ return []; }}, configurable: true}); } catch(e) {}
  try { Object.defineProperty(navigator, 'vibrate', {value: function(p){ post({t:'buzz', p:p}); return true; }, configurable: true}); } catch(e) {}
  try { Object.defineProperty(navigator, 'wakeLock', {value: {request: function(){ post({t:'awake', on:true}); return Promise.resolve({release: function(){ post({t:'awake', on:false}); return Promise.resolve(); }}); }}, configurable: true}); } catch(e) {}
})(); true;`;
