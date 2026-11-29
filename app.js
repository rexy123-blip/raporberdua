(() => {
  const $ = (id) => document.getElementById(id);
  const panels = ["hero","setupPanel","quizPanel","codePanel","joinPanel","waitingPanel","resultPanel"];
  let supabase = null, mode = "create", name = "", code = "", index = 0, answers = Array(40).fill(null);
  const show = (id) => {
    panels.forEach(p => $(p).classList.toggle("hidden", p !== id));
    const active = $(id);
    active.classList.remove("panel-enter");
    void active.offsetWidth;
    active.classList.add("panel-enter");
    window.scrollTo({top:0,behavior:"smooth"});
  };
  const configured = () => window.SUPABASE_URL.startsWith("https://") && window.SUPABASE_ANON_KEY.length > 30;
  function client() {
    if (!configured()) throw new Error("Website belum terhubung ke Supabase. Isi URL dan key di file config.js terlebih dahulu.");
    if (!supabase) supabase = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_ANON_KEY);
    return supabase;
  }
  function err(id, msg) { $(id).textContent = msg || ""; }
  function validName(v) { return v.trim().length >= 2 && v.trim().length <= 30; }
  function celebrate() {
    const box = $("celebration");
    box.innerHTML = "";
    const pieces = ["♥","♡","✦","✧","•"];
    for(let i=0;i<70;i++){
      const piece=document.createElement("span");
      piece.className="celebration-piece";
      piece.textContent=pieces[i % pieces.length];
      piece.style.setProperty("--x",`${Math.random()*100}vw`);
      piece.style.setProperty("--delay",`${Math.random()*0.8}s`);
      piece.style.setProperty("--duration",`${2.8+Math.random()*2.2}s`);
      piece.style.setProperty("--spin",`${-180+Math.random()*360}deg`);
      piece.style.setProperty("--size",`${10+Math.random()*15}px`);
      box.append(piece);
    }
    setTimeout(()=>{box.innerHTML="";},5200);
  }
  function beginQuiz() { index = 0; answers = Array(40).fill(null); renderQuestion(); show("quizPanel"); }
  function renderQuestion() {
    const q = LOVE_QUESTIONS[index];
    $("counter").textContent = `${String(index+1).padStart(2,"0")} / 40`;
    $("progressBar").style.width = `${(index+1)/40*100}%`;
    $("dimension").textContent = q.dimension.toUpperCase();
    $("questionText").textContent = q.text;
    document.querySelectorAll(".answer").forEach(b => b.classList.toggle("selected", Number(b.dataset.value) === answers[index]));
    $("prevBtn").style.visibility = index === 0 ? "hidden" : "visible";
    $("nextBtn").textContent = index === 39 ? "Selesaikan tes ♥" : "Berikutnya →";
    $("nextBtn").disabled = answers[index] === null;
    err("quizError","");
  }
  document.querySelectorAll(".answer").forEach(b => b.addEventListener("click", () => {
    answers[index] = Number(b.dataset.value);
    document.querySelectorAll(".answer").forEach(x => x.classList.toggle("selected", x === b));
    $("nextBtn").disabled = false;
  }));
  $("startBtn").onclick = () => { mode="create"; $("setupTitle").textContent="Siapa yang mulai duluan?"; $("setupDesc").textContent="Orang pertama mengisi tes dan akan mendapatkan kode untuk dibagikan ke pasangannya."; $("personName").value=""; err("setupError",""); show("setupPanel"); };
  $("joinBtn").onclick = () => { $("inviteInput").value=""; $("joinName").value=""; err("joinError",""); show("joinPanel"); };
  document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => show("hero"));
  $("continueBtn").onclick = () => {
    name=$("personName").value.trim();
    if(!validName(name)){err("setupError","Masukkan nama minimal 2 karakter.");return;}
    beginQuiz();
  };
  $("joinContinueBtn").onclick = () => {
    mode="join";
    code=$("inviteInput").value.trim().toUpperCase(); name=$("joinName").value.trim();
    if(!/^[A-Z0-9]{8}$/.test(code)){err("joinError","Kode harus terdiri dari 8 karakter.");return;}
    if(!validName(name)){err("joinError","Masukkan nama minimal 2 karakter.");return;}
    beginQuiz();
  };
  $("prevBtn").onclick = () => { if(index>0){index--;renderQuestion();} };
  $("nextBtn").onclick = async () => {
    if(answers[index]===null)return;
    if(index<39){index++;renderQuestion();return;}
    $("nextBtn").disabled=true; $("nextBtn").textContent="Menyimpan...";
    try {
      const db=client();
      if(mode==="create"){
        const {data,error}=await db.rpc("create_love_pair",{p_name:name,p_answers:answers});
        if(error)throw error;
        code=data; $("doneName").textContent=name+"."; $("inviteCode").textContent=code; show("codePanel");
      } else {
        const {data,error}=await db.rpc("join_love_pair",{p_code:code,p_name:name,p_answers:answers});
        if(error)throw error;
        const ready=await loadResult(code);
        if(!ready){
          $("waitingCode").textContent=code;
          show("waitingPanel");
        }
      }
    } catch(e) { err("quizError", e.message || "Terjadi kesalahan. Coba lagi."); }
    finally { $("nextBtn").disabled=false; $("nextBtn").textContent=index===39?"Selesaikan tes ♥":"Berikutnya →"; }
  };
  async function loadResult(c) {
    try {
      const {data,error}=await client().rpc("get_love_result",{p_code:c});
      if(error)throw error;
      if(!data || !data.completed){return false;}
      renderResult(data); return true;
    } catch(e) { throw e; }
  }
  function renderResult(data) {
    $("coupleNames").textContent=`${data.first_name}  &  ${data.second_name}`;
    const targetScore=Number(data.score);
    let shownScore=0;
    $("scoreNumber").textContent="0";
    const scoreTimer=setInterval(()=>{
      shownScore=Math.min(targetScore,shownScore+1);
      $("scoreNumber").textContent=shownScore;
      if(shownScore>=targetScore)clearInterval(scoreTimer);
    },16);
    let message=data.score>=90?"Kalian punya banyak keselarasan. Terus rawat komunikasi dan rasa saling menghargai.":data.score>=75?"Banyak hal yang seirama. Perbedaan kecil bisa jadi kesempatan untuk saling mengenal.":data.score>=60?"Ada beberapa kesamaan dan beberapa sudut pandang berbeda. Obrolkan dengan rasa ingin tahu.":"Kalian punya cara pandang yang unik. Jadikan perbedaan sebagai awal percakapan yang hangat.";
    $("scoreMessage").textContent=message;
    $("dimensionScores").innerHTML="";
    data.dimensions.forEach(d=>{
      const el=document.createElement("div");el.className="dimension-item";
      const strong=document.createElement("strong");strong.textContent=d.name;
      const value=document.createElement("span");value.textContent=d.score+"%";
      const bar=document.createElement("div");bar.className="mini-bar";
      const fill=document.createElement("i");fill.style.width=d.score+"%";bar.append(fill);
      el.append(strong,value,bar);$("dimensionScores").append(el);
    });
    $("reflectionText").textContent="Gunakan hasil ini sebagai pembuka obrolan: bagian mana yang paling terasa cocok, dan hal apa yang ingin kalian pahami lebih dalam dari satu sama lain?";
    const names=`${data.first_name} ${data.second_name}`.toLowerCase();
    if(names.includes("rayden") && names.includes("aulia")){
      $("specialLabel").textContent="RAYDEN & AULIA";
      $("specialText").textContent="Untuk Rayden & Aulia: semoga tiap selisih menjadi cara kalian saling mengenal, dan setiap hari kalian punya alasan baru untuk pulang satu sama lain. Cintailah dengan lembut, bertumbuhlah dengan jujur, dan tetaplah menjadi rumah bagi hati masing-masing.";
    }else{
      $("specialLabel").textContent=`${data.first_name.toUpperCase()} & ${data.second_name.toUpperCase()}`;
      $("specialText").textContent=`Untuk ${data.first_name} & ${data.second_name}: dua hati yang berani belajar satu sama lain adalah kisah yang indah. Teruslah memilih, memahami, dan tumbuh bersama.`;
    }
    show("resultPanel");
    celebrate();
  }
  $("copyCode").onclick=()=>copy(code,"copyCode");
  $("copyWaiting").onclick=()=>copy(code,"copyWaiting");
  async function copy(value,id){try{await navigator.clipboard.writeText(value);$(id).textContent="Tersalin ✓";setTimeout(()=>$(id).textContent="Salin",1600);}catch{$(id).textContent=value;}}
  $("checkResultBtn").onclick=async()=>{err("codeError","Memeriksa...");try{const ok=await loadResult(code);if(!ok)err("codeError","Pasangan belum menyelesaikan tes. Coba periksa lagi nanti.");}catch(e){err("codeError",e.message);}};
  $("homeBtn").onclick=$("waitingHome").onclick=$("resultHome").onclick=()=>show("hero");
  $("waitingCheck").onclick=async()=>{err("waitingError","Memeriksa...");try{const ok=await loadResult(code);if(!ok)err("waitingError","Rapor belum tersedia. Pasanganmu mungkin belum selesai.");}catch(e){err("waitingError",e.message);}};
  $("printBtn").onclick=()=>window.print();
  // After second participant submits, show report. This screen is also used if the report is not ready.
  const originalJoin = $("joinContinueBtn").onclick;
  $("inviteInput").addEventListener("input",e=>e.target.value=e.target.value.toUpperCase().replace(/[^A-Z0-9]/g,""));
})();
