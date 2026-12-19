import { initializeApp, deleteApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, updateProfile } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { getFirestore, collection, doc, addDoc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, query, where, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDQNXfcOxhCusbwTE6UK-DwKA_-x__rmhk",
  authDomain: "esa-brand.firebaseapp.com",
  projectId: "esa-brand",
  messagingSenderId: "290350522134",
  appId: "1:290350522134:web:8b32c63eb5635cab0bba37"
};
export const OWNER_EMAIL = "esa.brand.eg@gmail.com";
export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app), db = getFirestore(app);
export { initializeApp, deleteApp, getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut, updateProfile,
  collection, doc, addDoc, setDoc, updateDoc, deleteDoc, getDoc, getDocs, query, where, serverTimestamp };
export const firebaseConfigExport = firebaseConfig;

// الصور بتتحفظ جوه Firestore نفسه من غير أي تخزين خارجي:
// الصورة بتتضغط في المتصفح وتتحفظ base64 في مستند منفصل في مجموعة images،
// وبنخزن مرجعها esaimg:ID في المنتج أو المحتوى أو الطلب.
const _imgCache=new Map();
export async function compressImage(file,kind="content"){
 if(!file||!/^image\//.test(file.type||""))throw new Error("type");
 if(file.size>25*1024*1024)throw new Error("big");
 const bmp=await Promise.race([createImageBitmap(file).catch(()=>null),new Promise(r=>setTimeout(()=>r(null),3000))]);
 let src=bmp,url=null;
 if(!src){url=URL.createObjectURL(file);src=await new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src=url;});}
 const W=src.width||src.naturalWidth,H=src.height||src.naturalHeight;
 const maxDim=kind==="logo"?700:kind==="hero"?1600:1280;
 const maxChars=kind==="logo"?380000:kind==="hero"?760000:620000;
 const keepAlpha=/png|webp|gif/i.test(file.type);
 let scale=Math.min(1,maxDim/Math.max(W,H)),data="";
 for(let attempt=0;attempt<14;attempt++){
  const w=Math.max(1,Math.round(W*scale)),h=Math.max(1,Math.round(H*scale));
  const cv=document.createElement("canvas");cv.width=w;cv.height=h;
  const cx=cv.getContext("2d");
  if(!keepAlpha){cx.fillStyle="#fff";cx.fillRect(0,0,w,h);}
  cx.drawImage(src,0,0,w,h);
  const q=Math.max(.42,.86-attempt*.045);
  data=cv.toDataURL(keepAlpha?"image/webp":"image/jpeg",q);
  if(keepAlpha&&data.length>maxChars&&attempt>7)data=cv.toDataURL("image/png");
  if(data.length<=maxChars)break;
  scale*=.82;
 }
 if(url)URL.revokeObjectURL(url);
 if(bmp&&bmp.close)bmp.close();
 if(!data||data.length>880000)throw new Error("big");
 return data;
}
export async function saveImageToFirestore(file,kind="content"){
 const data=await compressImage(file,kind);
 const u=auth.currentUser;
 const docRef=await addDoc(collection(db,"images"),{
  data,kind,public:kind!=="customOrders",ownerUid:u?u.uid:"",createdAt:serverTimestamp()});
 return "esaimg:"+docRef.id;
}
export function resolveImageRef(ref){
 if(!ref||!String(ref).startsWith("esaimg:"))return Promise.resolve(ref||"");
 const id=String(ref).slice(7);
 if(!_imgCache.has(id))_imgCache.set(id,getDoc(doc(db,"images",id))
  .then(s=>s.exists()?(s.data().data||""):"").catch(()=>"" ));
 return _imgCache.get(id);
}
function _resolveImgEl(el){
 const v=el.getAttribute("src")||"";
 if(v.startsWith("esaimg:")){el.removeAttribute("src");resolveImageRef(v).then(d=>{if(d)el.src=d;});}
}
function _resolveAnchorEl(el){
 const v=el.getAttribute("href")||"";
 if(v.startsWith("esaimg:"))resolveImageRef(v).then(d=>{if(d)el.href=d;});
}
function _scanImages(root){
 if(!root||!root.querySelectorAll)return;
 root.querySelectorAll('img[src^="esaimg:"]').forEach(_resolveImgEl);
 root.querySelectorAll('a[href^="esaimg:"]').forEach(_resolveAnchorEl);
}
if(typeof document!=="undefined"){
 _scanImages(document);
 new MutationObserver(muts=>{
  for(const m of muts){
   if(m.type==="attributes"){
    if(m.target.tagName==="IMG")_resolveImgEl(m.target);
    if(m.target.tagName==="A")_resolveAnchorEl(m.target);
   }else m.addedNodes.forEach(n=>{
    if(n.nodeType!==1)return;
    if(n.tagName==="IMG")_resolveImgEl(n);
    if(n.tagName==="A")_resolveAnchorEl(n);
    _scanImages(n);
   });
  }
 }).observe(document.documentElement,{childList:true,subtree:true,attributes:true,attributeFilter:["src","href"]});
}


export const CATS = {women:"نسائي",men:"رجالي",kids:"أطفال",baby:"رضع"};
export const CAT_EN = {women:"WOMEN",men:"MEN",kids:"KIDS",baby:"BABY"};
export const STATUS = {review:"قيد المراجعة",awaiting_approval:"بانتظار موافقتك على السعر",awaiting_deposit:"بانتظار دفع المقدم",in_production:"جاري التنفيذ",ready:"جاهز",delivered:"تم التسليم",new:"طلب جديد",confirmed:"تم التأكيد",shipped:"تم الشحن",cancelled:"ملغي",rejected:"مرفوض"};
export const DEMO = [
 {id:"demo1",order:1,featured:true,isNew:true,name:"طقم كلاسيك نيت نبيتي",category:"women",price:0,oldPrice:0,colors:["نبيتي","أسود","كحلي","بني","أوف وايت"],sizes:["S","M","L","XL"],description:"طقم نيت كلاسيك: توب هاف زيب وبنطلون وايد ليج. السعر النهائي بيتحدد عند الطلب من الصفحة.",available:true,icon:"set",imageUrl:"p-model-burgundy.jpg",images:["p-model-burgundy.jpg","p-knit-burgundy.jpg","p-model-black.jpg","p-model-navy.jpg","p-model-brown.jpg","p-model-off-white.jpg"]},
 {id:"demo2",order:2,featured:true,isNew:true,name:"بنطلون وايد ليج كلاسيك بكسرتين",category:"women",price:0,oldPrice:0,colors:["بيج","أسود","كحلي"],sizes:["S","M","L","XL","2XL"],description:"بنطلون كلاسيك هاي ويست بكسرتين من قدام، مناسب للشغل والخروجات. السعر النهائي بيتحدد عند الطلب من الصفحة.",available:true,icon:"pants",imageUrl:"p-trousers-beige.jpg",images:["p-trousers-beige.jpg","p-trousers-black.jpg","p-trousers-navy.jpg","p-trousers-all.jpg"]},
 {id:"demo3",order:3,featured:false,name:"طقم كلاسيك نيت أوف وايت",category:"women",price:0,colors:["أوف وايت","أسود","كحلي","نبيتي","بني"],sizes:["S","M","L","XL"],description:"طقم نيت كلاسيك بخامة ناعمة وقصة مريحة.",available:true,icon:"set",imageUrl:"p-knit-off-white.jpg",images:["p-knit-off-white.jpg","p-model-off-white.jpg","p-knit-black.jpg","p-knit-navy.jpg"]},
 {id:"demo4",order:4,featured:false,name:"قميص رجالي أبيض كلاسيك",category:"men",price:0,colors:["أبيض"],sizes:["M","L","XL","2XL"],description:"قميص كلاسيك بقصة نضيفة للشغل والمناسبات.",available:true,icon:"shirt",imageUrl:"p-men-shirt.jpg"},
 {id:"demo5",order:5,featured:false,name:"بولو رجالي كحلي",category:"men",price:0,colors:["كحلي"],sizes:["M","L","XL"],description:"بولو عملي للبس اليومي والشغل.",available:true,icon:"shirt",imageUrl:"p-men-polo.jpg"},
 {id:"demo6",order:6,featured:false,name:"فستان بناتي أنيق",category:"kids",price:0,colors:["بينك"],sizes:["4 سنوات","6 سنوات","8 سنوات","10 سنوات"],description:"فستان بناتي بتصميم أنيق للمناسبات والخروجات.",available:true,icon:"dress",imageUrl:"p-kids-dress.jpg"},
 {id:"demo7",order:7,featured:false,name:"طقم أطفال كاجوال",category:"kids",price:0,colors:["بيج"],sizes:["4 سنوات","6 سنوات","8 سنوات"],description:"طقم عملي ومريح للبس اليومي.",available:true,icon:"set",imageUrl:"p-kids-set.jpg"},
 {id:"demo8",order:8,featured:false,name:"طقم رضع قطن",category:"baby",price:0,colors:["أبيض","بيج"],sizes:["0-3 شهور","3-6 شهور","6-12 شهر"],description:"طقم رضع قطن مريح وآمن على بشرة البيبي.",available:true,icon:"set",imageUrl:"p-baby-set.jpg"},
 {id:"demo9",order:9,featured:false,name:"فستان بيبي",category:"baby",price:0,colors:["أبيض"],sizes:["0-6 شهور","6-12 شهر","12-18 شهر"],description:"فستان رضع ناعم على بشرة البيبي.",available:true,icon:"dress",imageUrl:"p-baby-dress.jpg"},
 {id:"demo10",order:10,featured:true,name:"طقم كلاسيك نيت أسود",category:"women",price:0,colors:["أسود","نبيتي","كحلي","بني","أوف وايت"],sizes:["S","M","L","XL"],description:"طقم نيت كلاسيك: توب هاف زيب وبنطلون وايد ليج.",available:true,icon:"set",imageUrl:"p-model-black.jpg",images:["p-model-black.jpg","p-knit-black.jpg"]},
 {id:"demo11",order:11,featured:false,name:"بنطلون وايد ليج أسود",category:"women",price:0,colors:["أسود","بيج","كحلي"],sizes:["S","M","L","XL","2XL"],description:"بنطلون كلاسيك هاي ويست بكسرتين من قدام.",available:true,icon:"pants",imageUrl:"p-trousers-black.jpg",images:["p-trousers-black.jpg","p-trousers-beige.jpg","p-trousers-navy.jpg"]},
 {id:"demo12",order:12,featured:false,name:"طقم كلاسيك نيت كحلي",category:"women",price:0,colors:["كحلي","أسود","نبيتي","بني","أوف وايت"],sizes:["S","M","L","XL"],description:"طقم نيت كلاسيك بخامة ناعمة وقصة مريحة.",available:true,icon:"set",imageUrl:"p-model-navy.jpg",images:["p-model-navy.jpg","p-knit-navy.jpg"]}
];
export const $ = s => document.querySelector(s);
export const esc = s => String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
export const money = n => Number(n)>0 ? Number(n).toLocaleString("ar-EG")+" جنيه" : "السعر عند الطلب";
export function toast(t){let el=$("#toast");if(!el){el=document.createElement("div");el.id="toast";document.body.appendChild(el);}el.textContent=t;el.classList.add("show");setTimeout(()=>el.classList.remove("show"),3400);}
export function garment(icon){
 const paths={dress:'<path d="M42 12 L58 12 L54 34 L70 88 L30 88 L46 34 Z"/><path d="M42 12 Q50 20 58 12"/>',
 pants:'<path d="M34 10 L66 10 L70 90 L56 90 L50 40 L44 90 L30 90 Z"/><path d="M34 20 L66 20"/>',
 shirt:'<path d="M38 14 L20 26 L30 40 L36 36 L36 88 L64 88 L64 36 L70 40 L80 26 L62 14 Q50 24 38 14 Z"/>',
 set:'<path d="M38 10 L22 20 L30 32 L36 28 L36 48 L64 48 L64 28 L70 32 L78 20 L62 10 Q50 18 38 10 Z"/><path d="M36 56 L64 56 L66 90 L54 90 L50 70 L46 90 L34 90 Z"/>'};
 return `<svg viewBox="0 0 100 100">${paths[icon]||paths.shirt}</svg>`;
}
export const ICONS={
 truck:'<path d="M2 6h12v10H2z"/><path d="M14 10h4l3 3v3h-7"/><circle cx="6.5" cy="18" r="1.8"/><circle cx="17" cy="18" r="1.8"/>',
 eye:'<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="3"/>',
 cash:'<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="3"/><path d="M5.5 9.5h.01M18.5 14.5h.01"/>',
 scissors:'<circle cx="6" cy="6" r="2.6"/><circle cx="6" cy="18" r="2.6"/><path d="M8.2 7.8 20 19M8.2 16.2 20 5"/>',
 heart:'<path d="M12 20.5C7 16.5 3.5 13.3 3.5 9.6 3.5 6.9 5.5 5 8 5c1.7 0 3.2.9 4 2.2C12.8 5.9 14.3 5 16 5c2.5 0 4.5 1.9 4.5 4.6 0 3.7-3.5 6.9-8.5 10.9z"/>',
 shield:'<path d="M12 3l7 3v6c0 4.5-3 7.6-7 9-4-1.4-7-4.5-7-9V6z"/><path d="M9 12l2 2 4-4.5"/>',
 headset:'<path d="M4 13a8 8 0 0 1 16 0"/><rect x="3" y="13" width="4" height="6" rx="2"/><rect x="17" y="13" width="4" height="6" rx="2"/><path d="M20 19a3 3 0 0 1-3 2h-3"/>',
 sparkle:'<path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z"/><path d="M19 15.5l.8 2.2 2.2.8-2.2.8L19 21.5l-.8-2.2-2.2-.8 2.2-.8z"/>',
 search:'<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.8-3.8"/>',
 bag:'<path d="M5 8h14l-1.2 12H6.2z"/><path d="M8.5 10V6.5a3.5 3.5 0 0 1 7 0V10"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4.5 20.5a7.5 7.5 0 0 1 15 0"/>',
 ruler:'<rect x="3" y="9" width="18" height="6" rx="1.5"/><path d="M7 9v3M11 9v3M15 9v3M19 9v3"/>',
 pin:'<path d="M12 21s-7-5.6-7-11a7 7 0 0 1 14 0c0 5.4-7 11-7 11z"/><circle cx="12" cy="10" r="2.6"/>'
};
export const icon=(n,cls="ic")=>`<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n]||""}</svg>`;
export const COLOR_HEX={"أبيض":"#f7f3ec","أسود":"#2b2622","رمادي":"#9a958e","بيج":"#d9c3a3","كحلي":"#26355c","كافيه":"#8a6a4a","زيتي":"#6b7248","بني":"#5d4030","بينك":"#e8a7bf","نبيتي":"#6e2434","أزرق":"#4a6fa5","موف":"#9b7ebd","أحمر":"#b23a3a","أخضر":"#4e7a52","أصفر":"#e3c565","برتقالي":"#d98243","سماوي":"#9fc6dd","لبني":"#a8c8e0","دهبي":"#c9a24b","ذهبي":"#c9a24b","فضي":"#c4c4c4","كريمي":"#f1e6d2","جملي":"#c19a6b","هافان":"#a9744f","عنابي":"#5e2129","فيروزي":"#4fa8a0","تركوازي":"#4fa8a0","لافندر":"#c3b2dd","خوخي":"#f2c4a0","طوبي":"#a85b47","رصاصي":"#7d7d7d","سكري":"#efe6da","أوف وايت":"#f4efe6"};
export const colorHex=c=>COLOR_HEX[String(c||"").trim()]||"#cbb79b";
export const needsOptions=p=>((p.sizes||[]).length>1||(p.colors||[]).length>1);
export function productCard(p){
 const off=p.available===false;
 const offer=offerFor(p);
 const badge=(offer?`<span class="badge-offer">${esc(offer.label)}</span>`:"")
  +(p.isNew?`<span class="badge-new">جديد</span>`:p.featured?`<span class="badge-new">مميز</span>`:p.custom?`<span class="badge-new">تصميم خاص</span>`:"");
 const alt=(p.images||[]).find(x=>x&&x!==p.imageUrl);
 const dots=(p.colors||[]).slice(0,5).map(c=>`<span class="cdot" style="background:${colorHex(c)}" title="${esc(c)}"></span>`).join("");
 const quick=off?`<button class="quick" disabled>غير متوفر حاليا</button>`
  :needsOptions(p)?`<a class="quick" href="product.html?id=${encodeURIComponent(p.id)}">اختار اللون والمقاس +</a>`
  :`<button class="quick" data-add="${esc(p.id)}">ضيف للسلة +</button>`;
 const ph=p.imageUrl?`<img class="main" src="${esc(p.imageUrl)}" alt="${esc(p.name)}" loading="lazy">${alt?`<img class="alt" src="${esc(alt)}" alt="" loading="lazy" aria-hidden="true">`:""}`:garment(p.icon);
 const priceHTML=offer
  ?`<span class="price offer-price">${money(offer.finalPrice)}<span class="old">${money(p.price)}</span></span>`
  :`<span class="price">${money(p.price)}${p.oldPrice>p.price&&p.price>0?`<span class="old">${money(p.oldPrice)}</span>`:""}</span>`;
 return `<div class="card"><div class="ph-wrap"><a class="ph" href="product.html?id=${encodeURIComponent(p.id)}">${badge?`<span class="badges">${badge}</span>`:""}${ph}</a>${quick}</div>
 <div class="bd"><span class="catname">${CAT_EN[p.category]||""}</span><h3><a href="product.html?id=${encodeURIComponent(p.id)}">${esc(p.name)}</a></h3>
 <div class="price-row">${priceHTML}${dots?`<span class="cdots">${dots}</span>`:""}</div></div></div>`;
}
export const GOVS=["القاهرة","الجيزة","الإسكندرية","الدقهلية","البحر الأحمر","البحيرة","الفيوم","الغربية","الإسماعيلية","المنوفية","المنيا","القليوبية","الوادي الجديد","السويس","أسوان","أسيوط","بني سويف","بورسعيد","دمياط","الشرقية","جنوب سيناء","كفر الشيخ","مطروح","الأقصر","قنا","شمال سيناء","سوهاج"];
export function shippingFor(gov){
 const sales=(content&&content.sales)||{};
 if(sales.shippingMode==="flat"){
  const v=Number(sales.shippingFlat);
  return sales.shippingFlat!==""&&sales.shippingFlat!=null&&!isNaN(v)&&v>0?v:null;
 }
 if(sales.shippingMode==="perGov"){
  if(!gov)return null;
  const tb=sales.shippingTable;
  if(tb&&typeof tb==="object"&&tb[gov]!=null&&tb[gov]!==""&&!isNaN(Number(tb[gov])))return Number(tb[gov]);
  return null;
 }
 return null;
}
// ===== محتوى الموقع القابل للتحكم من الداش بورد: settings/content =====
export const DEFAULT_CONTENT={
 brand:{name:"E.S.A Brand",tagline:"Elegance in Every Detail",slogan:"مش مجرد لبس، دي تفاصيل بتعبر عنك.",logoUrl:"logo-wide.png"},
 announcement:{text:"",visible:false},
 hero:{imageUrl:"hero-model.jpg",title:"مش مجرد لبس،\nدي تفاصيل بتعبر عنك",subtitle:"Women • Men • Kids • Baby — من الإسكندرية",btn1Text:"شوف المتجر",btn1Link:"shop.html",btn2Text:"اطلب تصميمك",btn2Link:"custom.html"},
 categories:[
  {id:"women",name:"نسائي",en:"WOMEN",imageUrl:"cat-women.jpg",visible:true,order:1,link:"shop.html?cat=women"},
  {id:"men",name:"رجالي",en:"MEN",imageUrl:"cat-men.jpg",visible:true,order:2,link:"shop.html?cat=men"},
  {id:"kids",name:"أطفال",en:"KIDS",imageUrl:"cat-kids.jpg",visible:true,order:3,link:"shop.html?cat=kids"},
  {id:"baby",name:"رضع",en:"BABY",imageUrl:"cat-baby.jpg",visible:true,order:4,link:"shop.html?cat=baby"},
  {id:"custom",name:"اطلب تصميمك",en:"CUSTOM ORDER",imageUrl:"cat-custom.jpg",visible:true,order:5,link:"custom.html"}],
 sections:[
  {id:"categories",title:"تسوق حسب القسم",visible:true,order:1},
  {id:"newArrivals",title:"وصل حديثا",visible:true,order:2},
  {id:"offers",title:"العروض",visible:true,order:3},
  {id:"custom",title:"شفت لبس عجبك ومش لاقيه؟",visible:true,order:4},
  {id:"picks",title:"حاجات هتعجبك",visible:true,order:5},
  {id:"why",title:"ليه E.S.A Brand؟\nمش مجرد لبس، دي تفاصيل بتعبر عنك",visible:true,order:6}],
 why:{imageUrl:"cat-custom.jpg",title:"ليه E.S.A Brand؟\nمش مجرد لبس، دي تفاصيل بتعبر عنك",points:[
  {title:"بنصمم وننفذ الستايل اللي يشبهك",text:"مش بنبيعك قطعة جاهزة وخلاص، بنعمل اللبس على ذوقك وتفاصيلك."},
  {title:"شفت لبس مش لاقيه؟ ابعت صورته",text:"ابعتلنا صورة أي قطعة عجباك ومش لاقيها في أي حتة، وإحنا نعملهالك."},
  {title:"لكل العيلة من مكان واحد",text:"نسائي ورجالي وأطفال ورضع، من براند واحد في إسكندرية."}]},
 customBlock:{imageUrl:"cat-custom.jpg",title:"شفت لبس عجبك ومش لاقيه؟",text:"ابعت صورته وإحنا ننفذهولك على ذوقك، زي ما هو أو بالتعديل اللي تحبه.",btnText:"ابعت صورة تصميمك"},
 footer:{facebook:"https://www.facebook.com/share/18rbVrzeyE/",instagram:"https://www.instagram.com/e.s.abrand",telegram:"https://t.me/ESABran",tiktok:"https://www.tiktok.com/@e.s.abrand9",email:OWNER_EMAIL,whatsapp:"",address:"Alexandria, Egypt",copyright:"© "+new Date().getFullYear()+" E.S.A Brand — كل الحقوق محفوظة"},
 sales:{shippingMode:"none",shippingFlat:"",shippingTable:{},paymentMethod:"",paymentInstructions:"",depositPercent:0,depositInstructions:"",fabricInstructions:""}
};
const clone=o=>JSON.parse(JSON.stringify(o));
function deepMerge(base,over){
 if(!over||typeof over!=="object")return base;
 for(const k of Object.keys(over)){
  const v=over[k];
  if(v&&typeof v==="object"&&!Array.isArray(v)&&base[k]&&typeof base[k]==="object"&&!Array.isArray(base[k]))deepMerge(base[k],v);
  else if(v!==undefined)base[k]=v;
 }
 return base;
}
// دمج القوائم اللي ليها id (الأقسام وأقسام الرئيسية) فوق الافتراضيات
function mergeById(defaults,saved){
 if(!Array.isArray(saved)||!saved.length)return clone(defaults);
 const out=clone(defaults);
 for(const item of saved){
  if(!item||!item.id)continue;
  const i=out.findIndex(x=>x.id===item.id);
  if(i>=0)out[i]={...out[i],...item}; else out.push(item);
 }
 return out;
}
export let content=clone(DEFAULT_CONTENT);
export let settings={depositPercent:0,whatsapp:"",paymentInstructions:"",depositInstructions:"",fabricInstructions:"",topbar:"",shippingTable:null,email:OWNER_EMAIL};
function syncSettings(){
 const s=content.sales||{},f=content.footer||{};
 settings={...s,depositPercent:Number(s.depositPercent)||0,whatsapp:f.whatsapp||"",
  paymentInstructions:s.depositInstructions||s.paymentInstructions||"",
  depositInstructions:s.depositInstructions||"",fabricInstructions:s.fabricInstructions||"",
  topbar:content.announcement&&content.announcement.visible?(content.announcement.text||""):"",
  shippingTable:s.shippingMode==="perGov"?(s.shippingTable||{}):null,email:f.email||OWNER_EMAIL};
 return settings;
}
let contentPromise=null;
export function loadContent(force=false){
 if(contentPromise&&!force)return contentPromise;
 contentPromise=(async()=>{
  let saved=null,legacy=null;
  try{const s=await getDoc(doc(db,"settings","content"));if(s.exists())saved=s.data();}catch(e){}
  try{const s=await getDoc(doc(db,"settings","main"));if(s.exists())legacy=s.data();}catch(e){}
  const merged=clone(DEFAULT_CONTENT);
  if(legacy){ // إعدادات قديمة من settings/main عشان ما تضيعش
   const table=legacy.shippingTable&&typeof legacy.shippingTable==="object"&&Object.keys(legacy.shippingTable).length?legacy.shippingTable:null;
   deepMerge(merged,{
    announcement:{text:legacy.topbar||"",visible:!!(legacy.topbar||"").trim()},
    footer:{whatsapp:legacy.whatsapp||"",email:legacy.email||OWNER_EMAIL},
    sales:{shippingMode:table?"perGov":"none",shippingTable:table||{},
     depositPercent:Number(legacy.depositPercent)||0,
     depositInstructions:legacy.paymentInstructions||"",fabricInstructions:legacy.fabricInstructions||""}});
  }
  if(saved){
   const {categories,sections,...rest}=saved;
   deepMerge(merged,rest);
   merged.categories=mergeById(DEFAULT_CONTENT.categories,categories);
   merged.sections=mergeById(DEFAULT_CONTENT.sections,sections);
  }
  content=merged; syncSettings(); applyContent();
  return content;
 })();
 return contentPromise;
}
export async function loadSettings(){await loadContent();return settings;}
// ===== العروض: collection offers =====
export let offers=[];
let offersPromise=null;
export function loadOffers(force=false){
 if(offersPromise&&!force)return offersPromise;
 offersPromise=(async()=>{
  try{const snap=await getDocs(collection(db,"offers"));
   offers=snap.docs.map(d=>({id:d.id,...d.data()}));}
  catch(e){offers=[];}
  renderOffersSection();
  return offers;
 })();
 return offersPromise;
}
const offerDate=v=>{
 if(!v)return null;
 if(v.toDate)return v.toDate();
 if(v.seconds)return new Date(v.seconds*1000);
 const d=new Date(v); return isNaN(d)?null:d;
};
export function offerLabel(o){
 const v=Number(o.value)||0;
 if(o.type==="percent")return "خصم "+v+"%";
 if(o.type==="amount")return "خصم "+money(v);
 if(o.type==="fixedPrice")return "بسعر "+money(v);
 return o.title||"عرض";
}
export function activeOffers(now=new Date()){
 return offers.filter(o=>{
  if(o.active!==true)return false;
  const st=offerDate(o.startAt),en=offerDate(o.endAt);
  if(st&&now<st)return false;
  if(en&&now>en)return false;
  return true;
 }).sort((a,b)=>(Number(a.order)||0)-(Number(b.order)||0));
}
export function offerFor(product){
 if(!product)return null;
 const price=Number(product.price)||0;
 if(price<=0)return null;
 let best=null;
 for(const o of activeOffers()){
  const scope=o.scope||"all";
  if(scope==="category"&&o.category!==product.category)continue;
  if(scope==="products"&&!(Array.isArray(o.productIds)&&o.productIds.includes(product.id)))continue;
  const v=Number(o.value)||0; if(v<=0)continue;
  let final=null;
  if(o.type==="percent")final=price*(1-v/100);
  else if(o.type==="amount")final=price-v;
  else if(o.type==="fixedPrice")final=v;
  else continue;
  final=Math.round(final);
  if(final<=0||final>=price)continue;
  if(!best||final<best.finalPrice)best={offer:o,finalPrice:final,discount:price-final,label:offerLabel(o)};
 }
 return best;
}
export function renderOffersSection(){
 const wrap=document.querySelector('[data-section="offers"]');
 if(!wrap)return;
 const sec=(content.sections||[]).find(s=>s.id==="offers");
 const list=activeOffers();
 if(!list.length||(sec&&sec.visible===false)){wrap.style.display="none";return;}
 wrap.style.display="";
 const grid=$("#offersGrid"); if(!grid)return;
 grid.innerHTML=list.map(o=>{
  const link=o.scope==="category"&&o.category?"shop.html?cat="+encodeURIComponent(o.category)
   :o.scope==="products"&&Array.isArray(o.productIds)&&o.productIds.length?"product.html?id="+encodeURIComponent(o.productIds[0])
   :"shop.html";
  return `<a class="offer-card" href="${link}">
   ${o.imageUrl?`<img src="${esc(o.imageUrl)}" alt="${esc(o.title||"عرض")}" loading="lazy">`:""}
   <span class="offer-badge">${esc(offerLabel(o))}</span>
   <span class="offer-copy"><b>${esc(o.title||"عرض خاص")}</b>${o.text?`<span>${esc(o.text)}</span>`:""}</span></a>`;
 }).join("");
}
const nl2br=s=>esc(s||"").replace(/\n/g,"<br>");
export function applyContent(){
 const c=content,b=c.brand||{},f=c.footer||{};
 // الهوية
 document.querySelectorAll("[data-brand-logo],.logo img,.drawer-logo,.footer-logo").forEach(img=>{
  if(b.logoUrl)img.src=b.logoUrl; if(b.name)img.alt=b.name;});
 document.querySelectorAll("[data-brand-name]").forEach(el=>{if(b.name)el.textContent=b.name;});
 document.querySelectorAll("[data-brand-tagline]").forEach(el=>{el.textContent=b.tagline||"";});
 document.querySelectorAll(".drawer-tag").forEach(el=>{el.textContent=(b.tagline||"").toUpperCase();});
 document.querySelectorAll("[data-brand-slogan],.footer-slogan").forEach(el=>{el.textContent=b.slogan||"";});
 document.querySelectorAll("[data-brand-address]").forEach(el=>{el.textContent=f.address||"";});
 if(b.name&&document.title.includes("E.S.A Brand"))document.title=document.title.replaceAll("E.S.A Brand",b.name);
 // شريط الإعلان العلوي
 const isDash=/(admin|owner)\.html/.test(location.pathname);
 let bar=$("#announcementBar");
 if(!bar&&!isDash){bar=document.createElement("div");bar.id="announcementBar";document.body.prepend(bar);}
 if(bar){
  const show=c.announcement&&c.announcement.visible&&(c.announcement.text||"").trim();
  bar.textContent=show?c.announcement.text.trim():"";
  bar.style.display=show?"block":"none";
 }
 // الهيرو
 const hero=document.querySelector(".hero");
 if(hero&&c.hero){
  const img=hero.querySelector("img"); if(img&&c.hero.imageUrl)img.src=c.hero.imageUrl;
  const k=hero.querySelector(".kicker"); if(k)k.textContent=(b.tagline||"").toUpperCase();
  const h=hero.querySelector("h1"); if(h&&c.hero.title)h.innerHTML=nl2br(c.hero.title);
  const p=hero.querySelector(".hero-copy p"); if(p)p.textContent=c.hero.subtitle||"";
  const btns=hero.querySelectorAll(".hero-cta .btn");
  [[c.hero.btn1Text,c.hero.btn1Link],[c.hero.btn2Text,c.hero.btn2Link]].forEach(([txt,link],i)=>{
   if(!btns[i])return;
   btns[i].textContent=txt||""; if(link)btns[i].href=link;
   btns[i].style.display=txt?"":"none";});
 }
 // الأقسام
 const cats=[...(c.categories||[])].sort((a,b2)=>(Number(a.order)||0)-(Number(b2.order)||0));
 for(const cat of cats){if(CATS[cat.id]!==undefined){CATS[cat.id]=cat.name;CAT_EN[cat.id]=cat.en||CAT_EN[cat.id];}}
 const homeCats=$("#homeCats");
 if(homeCats){
  homeCats.innerHTML=cats.filter(x=>x.visible!==false).map(x=>
   `<a class="cat-card${x.id==="custom"?" wide":""}" href="${esc(x.link||"#")}"><img src="${esc(x.imageUrl||"")}" alt="${esc(x.name)}"><span class="cat-name">${esc(x.name)}<span class="en">${esc(x.en||"")}</span></span></a>`).join("");
 }
 const drawerCats=document.querySelector(".drawer-cats");
 if(drawerCats){
  drawerCats.innerHTML=cats.filter(x=>x.visible!==false&&x.id!=="custom").map(x=>
   `<a href="${esc(x.link||"#")}">${esc(x.name)}</a>`).join("");
 }
 document.querySelectorAll("select").forEach(sel=>{
  [...sel.options].forEach(op=>{if(CATS[op.value])op.textContent=CATS[op.value];});
 });
 // أقسام الرئيسية: إظهار وترتيب وعنوان
 for(const sec of c.sections||[]){
  const wrap=document.querySelector(`[data-section="${sec.id}"]`);
  if(!wrap)continue;
  wrap.style.order=Number(sec.order)||0;
  if(sec.id!=="offers")wrap.style.display=sec.visible===false?"none":"";
  const titleEl=wrap.querySelector("[data-section-title]");
  if(titleEl&&sec.title&&sec.id!=="why"&&sec.id!=="custom")titleEl.textContent=sec.title;
 }
 // ليه
 const why=document.querySelector(".why-ed");
 if(why&&c.why){
  const img=why.querySelector(".why-img img"); if(img&&c.why.imageUrl)img.src=c.why.imageUrl;
  const h=why.querySelector("h2"); if(h&&c.why.title)h.innerHTML=nl2br(c.why.title);
  const pts=why.querySelector(".why-points");
  if(pts&&Array.isArray(c.why.points))pts.innerHTML=c.why.points.map((pt,i)=>
   `<div class="why-point"><span class="num">0${i+1}</span><div><h3>${esc(pt.title||"")}</h3><p>${esc(pt.text||"")}</p></div></div>`).join("");
 }
 // بلوك اطلب تصميمك
 const cb=document.querySelector(".custom-block");
 if(cb&&c.customBlock){
  const img=cb.querySelector("img"); if(img&&c.customBlock.imageUrl)img.src=c.customBlock.imageUrl;
  const h=cb.querySelector("h2"); if(h&&c.customBlock.title)h.textContent=c.customBlock.title;
  const p=cb.querySelector("p"); if(p)p.textContent=c.customBlock.text||"";
  const btn=cb.querySelector(".btn"); if(btn){btn.textContent=c.customBlock.btnText||"";btn.style.display=c.customBlock.btnText?"":"none";}
 }
 // الفوتر والتواصل
 document.querySelectorAll(".social-slot").forEach(el=>el.innerHTML=socialHTML("socials big"));
 const fs=document.querySelector(".footer-socials");
 if(fs)fs.innerHTML=socialLinksHTML();
 const mail=document.querySelector(".footer-mail");
 if(mail){mail.textContent=f.email||"";mail.href="mailto:"+(f.email||"");mail.style.display=f.email?"":"none";}
 const bottom=document.querySelector(".footer-bottom");
 if(bottom){
  const cp=(f.copyright||"").replace("{year}",new Date().getFullYear());
  bottom.textContent=cp+(f.address&&!cp.includes(f.address)?" • "+f.address:"");
 }
 const wa=(f.whatsapp||"").replace(/[^0-9]/g,"");
 document.querySelectorAll("[data-wa]").forEach(a=>{
  if(wa){a.href="https://wa.me/"+wa;a.style.display=a.id==="waFloat"?"grid":"";}
  else a.style.display="none";});
 renderOffersSection();
}
export let lastProducts=[];
export function normalizeProduct(p){
 return {...p,images:Array.isArray(p.images)&&p.images.length?p.images:(p.imageUrl?[p.imageUrl]:[]),
  featured:p.featured===true,isNew:p.isNew===true,order:Number(p.order)||0,
  available:p.available!==false,oldPrice:Number(p.oldPrice)||0,price:Number(p.price)||0};
}
export const byProductOrder=(a,b)=>((a.order||9999)-(b.order||9999))||((b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
export async function loadProducts(){
 const [snap]=await Promise.allSettled([getDocs(collection(db,"products")),loadContent(),loadOffers()]);
 let list=[];
 if(snap.status==="fulfilled")list=snap.value.docs.map(d=>({id:d.id,...d.data()}));
 lastProducts=(list.length?list:DEMO).map(normalizeProduct).sort(byProductOrder);
 return lastProducts;
}
// الدور: owner / admin / customer / null
export let currentUser=null, currentRole=null, currentAdminName="";
export function onUser(cb){
 onAuthStateChanged(auth, async u=>{
  currentUser=u; currentRole=null; currentAdminName="";
  if(u){
   if((u.email||"").toLowerCase()===OWNER_EMAIL){currentRole="owner";currentAdminName=u.displayName||"المالك";}
   else{
    try{const s=await getDoc(doc(db,"admins",u.uid));
     if(s.exists()&&s.data().active===true){currentRole="admin";currentAdminName=s.data().name||u.displayName||"أدمن";}
     else currentRole="customer";
    }catch(e){currentRole="customer";}
   }
  }
  renderAuthArea();
  cb(u,currentRole,currentAdminName);
 });
}
export function renderAuthArea(){
 const el=$("#authArea"); if(!el)return;
 if(!currentUser){el.innerHTML=`<a class="icon-btn" href="login.html" title="دخول" aria-label="دخول">${icon("user")}</a>`;return;}
 const name=currentRole==="owner"||currentRole==="admin"?currentAdminName:(currentUser.displayName||currentUser.email);
 let links="";
 if(currentRole==="owner")links=`<a href="owner.html">داش بورد المالك</a><a href="admin.html">داش بورد الأدمن</a>`;
 else if(currentRole==="admin")links=`<a href="admin.html">داش بورد الأدمن</a>`;
 el.innerHTML=`<span class="user-name">${esc(name)}${currentRole==="owner"?" (Owner)":currentRole==="admin"?" (أدمن)":""}</span>${links}<button class="icon-btn logout-btn" id="logoutBtn" title="خروج">خروج</button>`;
 const b=$("#logoutBtn"); if(b)b.onclick=async()=>{await signOut(auth);location.href="index.html";};
 const dn=$("#drawerUser"); if(dn)dn.innerHTML=links+`<a href="my-orders.html">طلباتي</a>`;
}
// السلة
export let cart=[]; try{cart=JSON.parse(localStorage.getItem("esa_cart")||"[]");}catch(e){cart=[];}
export function saveCart(){localStorage.setItem("esa_cart",JSON.stringify(cart));renderCartBadge();}
export function renderCartBadge(){const b=$("#cartBadge");if(!b)return;const n=cart.reduce((a,i)=>a+i.qty,0);b.textContent=n;b.style.display=n?"grid":"none";}
export function cartTotals(){
 const qty=cart.reduce((a,i)=>a+i.qty,0);
 const sub=cart.reduce((a,i)=>a+(Number(i.price)||0)*i.qty,0);
 let discount=0; const appliedMap={};
 for(const i of cart){
  const o=offerFor({id:i.id,category:i.category,price:Number(i.price)||0});
  if(!o)continue;
  const d=o.discount*i.qty; discount+=d;
  const key=o.offer.id||o.offer.title||"offer";
  if(!appliedMap[key])appliedMap[key]={id:o.offer.id||"",title:o.offer.title||o.label,discount:0};
  appliedMap[key].discount+=d;
 }
 return {qty,sub,discount,offersApplied:Object.values(appliedMap),after:sub-discount};
}
export function addToCartItem(item,opts={}){
 const f=cart.find(i=>i.id===item.id&&i.size===item.size&&i.color===item.color);
 if(f)f.qty+=item.qty; else cart.push(item);
 saveCart();
 if(opts.silent)toast("اتضاف للسلة ✓"); else showCartModal(item);
}
export function quickAdd(id){
 const p=lastProducts.find(x=>x.id===id); if(!p)return;
 if(needsOptions(p)){location.href="product.html?id="+encodeURIComponent(id);return;}
 addToCartItem({id:p.id,name:p.name,category:p.category||"",price:Number(p.price)||0,size:(p.sizes||[])[0]||"",color:(p.colors||[])[0]||"",qty:1,imageUrl:p.imageUrl||""});
}
export function showCartModal(item){
 document.querySelector("#cartModal")?.remove();
 const t=cartTotals();
 const sugg=lastProducts.filter(p=>p.available!==false&&p.id!==item.id).slice(0,4);
 const mini=p=>`<div class="mini-card"><a class="mini-ph" href="product.html?id=${encodeURIComponent(p.id)}">${p.imageUrl?`<img src="${esc(p.imageUrl)}" alt="${esc(p.name)}">`:garment(p.icon)}</a>
  <div class="mini-bd"><b>${esc(p.name)}</b><span class="mini-price">${money(p.price)}</span>
  ${needsOptions(p)?`<a class="btn small ghost" href="product.html?id=${encodeURIComponent(p.id)}">اختار اللون والمقاس</a>`:`<button class="btn small" data-add="${esc(p.id)}">ضيف للسلة</button>`}</div></div>`;
 const el=document.createElement("div"); el.id="cartModal";
 el.innerHTML=`<div class="modal-overlay" data-close></div>
 <div class="modal-box" role="dialog" aria-label="اتضاف للسلة">
  <button class="icon-btn modal-x" data-close aria-label="قفل">✕</button>
  <div class="modal-check">${icon("shield")}</div>
  <h3>اتضاف للسلة ✓</h3>
  <div class="modal-item">${item.imageUrl?`<img src="${esc(item.imageUrl)}" alt="">`:`<span class="modal-garment">${garment(item.icon)}</span>`}
   <div><b>${esc(item.name)}</b>
   <div class="muted small">${[item.color,item.size].filter(Boolean).map(esc).join(" • ")}${item.qty>1?` • الكمية ${item.qty}`:""}</div>
   <div class="price">${item.price?money(item.price*item.qty):"السعر عند الطلب"}</div></div></div>
  ${t.discount?`<div class="modal-total"><span>خصم العروض</span><b>-${money(t.discount)}</b></div>`:""}<div class="modal-total"><span>مجموع السلة (${t.qty} قطعة)</span><b>${t.after?money(t.after):"بيتحدد عند التأكيد"}</b></div>
  <div class="inline modal-actions"><button class="btn ghost" data-close>كمل تسوق</button><a class="btn cafe" href="cart.html">كمل الطلب</a></div>
  ${sugg.length?`<h4 class="modal-sugg-title">ممكن يعجبك كمان</h4><div class="mini-grid">${sugg.map(mini).join("")}</div>`:""}
 </div>`;
 document.body.appendChild(el);
 requestAnimationFrame(()=>el.classList.add("on"));
 el.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>el.remove());
}
export function headerHTML(){
 return `<header class="nav">
 <div class="nav-side"><button class="icon-btn" id="burger" aria-label="القائمة"><span class="burger-lines"><i></i><i></i><i></i></span></button>
 <button class="icon-btn" id="searchToggle" aria-label="بحث">${icon("search")}</button></div>
 <a class="logo" href="index.html"><img data-brand-logo src="logo-wide.png" alt="E.S.A Brand"></a>
 <div class="nav-side end"><span id="authArea"></span>
 <a class="icon-btn cart-link" href="cart.html" title="السلة" aria-label="السلة">${icon("bag")}<span id="cartBadge"></span></a></div>
 <form class="head-search" id="headSearch" action="shop.html" method="get" role="search">
  <input name="q" placeholder="دور على منتج..." aria-label="بحث">
  <button type="submit" aria-label="بحث">${icon("search")}</button></form></header>
 <div id="drawerOverlay"></div>
 <aside id="drawer"><button class="icon-btn drawer-x" id="drawerClose" aria-label="قفل">✕</button>
 <img class="drawer-logo" data-brand-logo src="logo-wide.png" alt="E.S.A Brand"><div class="drawer-tag">ELEGANCE IN EVERY DETAIL</div>
 <nav><a href="index.html">الرئيسية <span>HOME</span></a><a href="shop.html">المتجر <span>SHOP</span></a>
 <a href="custom.html">اطلب تصميمك <span>CUSTOM</span></a><a href="my-orders.html">طلباتي <span>MY ORDERS</span></a>
 <a href="contact.html">تواصل معنا <span>CONTACT</span></a><span id="drawerUser"></span></nav>
 <div class="drawer-cats"><a href="shop.html?cat=women">نسائي</a><a href="shop.html?cat=men">رجالي</a><a href="shop.html?cat=kids">أطفال</a><a href="shop.html?cat=baby">رضع</a></div>
 <div class="drawer-foot">Women • Men • Kids • Baby<br><span data-brand-address>Alexandria, Egypt</span></div></aside>`;
}

export const SOCIALS=[
 {key:"facebook",name:"فيسبوك",icon:'<path d="M13.5 21v-7h2.4l.4-3h-2.8V9.1c0-.9.3-1.5 1.6-1.5h1.3V4.9c-.3 0-1.1-.1-2-.1-2 0-3.4 1.2-3.4 3.5V11H8.5v3H11v7h2.5z"/>'},
 {key:"instagram",name:"إنستجرام",icon:'<rect x="4" y="4" width="16" height="16" rx="4.5" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="12" cy="12" r="3.6" fill="none" stroke="currentColor" stroke-width="1.8"/><circle cx="17" cy="7" r="1.2"/>'},
 {key:"telegram",name:"تيليجرام",icon:'<path d="M21.9 4.4 18.8 19c-.2 1-.8 1.3-1.7.8l-4.7-3.5-2.3 2.2c-.3.3-.5.5-1 .5l.4-4.8 8.7-7.9c.4-.3-.1-.5-.6-.2L6.8 12.9 2.2 11.4c-1-.3-1-1 .2-1.5l18-6.9c.8-.3 1.6.2 1.5 1.4z"/>'},
 {key:"tiktok",name:"تيك توك",icon:'<path d="M16.6 3c.4 2 1.7 3.4 3.9 3.6v3c-1.5 0-2.8-.5-3.9-1.3v6.2c0 3.4-2.3 5.5-5.3 5.5A5.2 5.2 0 0 1 6 14.7c0-3 2.4-5.3 5.6-5.1v3.1c-1.4-.3-2.6.7-2.6 2 0 1.2 1 2.1 2.2 2.1 1.4 0 2.4-1 2.4-2.7V3h3z"/>'},
];
export function socialLinksHTML(){
 const f=(content&&content.footer)||{};
 return SOCIALS.filter(s=>f[s.key]).map(s=>`<a href="${esc(f[s.key])}" target="_blank" rel="noopener" title="${s.name}" aria-label="${s.name}"><svg viewBox="0 0 24 24">${s.icon}</svg></a>`).join("");
}
export function socialHTML(cls="socials"){
 return `<div class="${cls}">`+socialLinksHTML()+`</div>`;
}

export function footerHTML(){
 return `<footer class="site-footer"><div class="footer-in"><img class="footer-logo" data-brand-logo src="logo-wide.png" alt="E.S.A Brand"><p class="footer-slogan" data-brand-slogan>مش مجرد لبس، دي تفاصيل بتعبر عنك.</p>${socialHTML("socials footer-socials")}<nav class="footer-links"><a href="index.html">الرئيسية</a><a href="shop.html">المتجر</a><a href="custom.html">اطلب تصميمك</a><a href="my-orders.html">طلباتي</a><a href="contact.html">تواصل معنا</a></nav><a class="footer-mail" href="mailto:esa.brand.eg@gmail.com">esa.brand.eg@gmail.com</a><a class="footer-wa" data-wa target="_blank" rel="noopener" style="display:none">كلمنا واتساب</a><div class="footer-bottom">© ${new Date().getFullYear()} E.S.A Brand — كل الحقوق محفوظة • Alexandria, Egypt</div></div></footer>
 <a id="waFloat" data-wa target="_blank" rel="noopener" style="display:none" aria-label="كلمنا واتساب" title="كلمنا واتساب"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.2 14.2c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3z"/></svg></a>
 <div id="toast"></div>`;
}
export function whyHTML(){
 const w=content.why||DEFAULT_CONTENT.why;
 return `<section class="why-ed" data-section="why"><div class="why-img"><img src="${esc(w.imageUrl||"cat-custom.jpg")}" alt="أتيليه E.S.A Brand" loading="lazy"></div>
 <div class="why-copy"><div class="kicker">WHY E.S.A BRAND</div>
 <h2>${nl2br(w.title||"")}</h2>
 <p class="why-lead">إحنا بنصمم وننفذ الهدوم بنفسنا، فكل قطعة طالعة بتفاصيل معمولة على ذوق اللي هيلبسها.</p>
 <div class="why-points">${(w.points||[]).map((pt,i)=>`<div class="why-point"><span class="num">0${i+1}</span><div><h3>${esc(pt.title||"")}</h3><p>${esc(pt.text||"")}</p></div></div>`).join("")}</div></div></section>`;
}
export function mountChrome(){
 const h=$("#chrome-header"); if(h)h.innerHTML=headerHTML();
 let f=$("#chrome-footer");
 if(!f && !/(admin|owner)\.html/.test(location.pathname)){f=document.createElement("div");f.id="chrome-footer";document.body.appendChild(f);}
 if(f)f.innerHTML=footerHTML();
 const toggle=open=>{$("#drawer").classList.toggle("on",open);$("#drawerOverlay").classList.toggle("on",open);document.body.style.overflow=open?"hidden":"";};
 const b=$("#burger"); if(b)b.onclick=()=>toggle(true);
 const x=$("#drawerClose"); if(x)x.onclick=()=>toggle(false);
 const o=$("#drawerOverlay"); if(o)o.onclick=()=>toggle(false);
 const st=$("#searchToggle"); if(st)st.onclick=()=>{const f=$("#headSearch");f.classList.toggle("open");if(f.classList.contains("open"))f.querySelector("input").focus();};
 document.querySelectorAll(".social-slot").forEach(el=>el.innerHTML=socialHTML("socials big"));
 document.addEventListener("click",e=>{
  const b=e.target.closest("[data-add]"); if(b){e.preventDefault();quickAdd(b.dataset.add);}
 });
 renderCartBadge(); loadContent(); loadOffers();
}
export const fmtDate = ts => { try{const d=ts&&ts.toDate?ts.toDate():new Date(ts);return d.toLocaleString("ar-EG");}catch(e){return "";} };
