/* No transport is connected to the private prototype. Prepare correspondence locally;
   no submission is sent until the visitor explicitly sends the email in their mail app. */
(() => {
  const address = "info@webanatomy.ru";
  const norm = t => (t || "").replace(/\s+/g," ").trim();
  function label(el) {
    return norm(el.getAttribute("aria-label") || el.placeholder || el.labels?.[0]?.textContent || el.closest(".form-brief_section")?.querySelector("h2")?.textContent || el.name);
  }
  function details(form) {
    let section = "", all = [];
    for (const el of form.elements) {
      if (!(el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement || el instanceof HTMLSelectElement) || el.disabled) continue;
      const title = norm(el.closest(".form-brief_section")?.querySelector("h2")?.textContent);
      let str, key=label(el);
      if (el.type==="file") {
        if (!el.files?.length) continue;
        str = key + ": " + [...el.files].map(f=>f.name).join(", ")+" (прикрепить к письму)";
      } else if (["radio","checkbox"].includes(el.type)) {
        if (!el.checked) continue;
        str = key;
      } else {
        if (!el.value.trim()) continue;
        str = key + ": " + el.value.trim();
      }
      if(title && title!==section) {all.push("","— "+title);section=title;}
      all.push(str);
    }
    return all.join("\n").trim();
  }
  const previous=new WeakMap();
  document.addEventListener("submit", event=>{
    const f=event.target;
    if(!(f instanceof HTMLFormElement))return;
    event.preventDefault();event.stopImmediatePropagation();
    if(!f.reportValidity())return;
    const tel=f.querySelector('input[type="tel"]');
    if(tel && tel.value.replace(/\D/g,"").length < 10) {tel.setCustomValidity("Введите номер с кодом города или оператора.");tel.reportValidity();tel.addEventListener("input",()=>tel.setCustomValidity(""),{once:true});return;}
    if(!f.matches(".form,.form-brief"))return;
    const brief=f.classList.contains("form-brief"), pane=f.closest(".tabs-content_item");
    const kind=pane ? norm([...document.querySelectorAll(".tabs-head_button")].find(b=>b.dataset.id===pane.dataset.id)?.textContent) : "";
    const subject=brief ? "Бриф: "+(kind||"проект") : "Консультация — "+norm(document.querySelector("main h1")?.getAttribute("aria-label") || document.querySelector("main h1")?.textContent || "проект");
    const body=(brief?"Здравствуйте! Направляю бриф.":"Здравствуйте! Хочу обсудить проект. Свяжитесь со мной, пожалуйста.")+"\n\n"+details(f);
    let box=f.querySelector(".wa-mail-tools");
    if(!box){box=document.createElement("div");box.className="wa-mail-tools";box.setAttribute("aria-live","polite");f.append(box);}
    box.hidden=false;box.replaceChildren();
    const p=document.createElement("p");box.append(p);
    const full="mailto:"+address+"?subject="+encodeURIComponent(subject)+"&body="+encodeURIComponent(body);
    const long=full.length>2200;
    const files=[...f.querySelectorAll('input[type="file"]')].some(i=>i.files?.length);
    p.textContent=long?"Скачайте бриф и приложите его к письму.": "Черновик готов. Откройте его в почте, проверьте и отправьте.";
    if(files)p.textContent+=" Выбранные файлы приложите вручную.";
    const blob=new Blob(["\uFEFF"+subject+"\n\n"+body],{type:"text/plain;charset=utf-8"});
    if(previous.has(f))URL.revokeObjectURL(previous.get(f));const url=URL.createObjectURL(blob);previous.set(f,url);
    const mail=document.createElement("a");mail.href=long?"mailto:"+address+"?subject="+encodeURIComponent(subject):full;mail.textContent="Открыть в почте";
    const save=document.createElement("a");save.href=url;save.download=brief?"brief-web-anatomy.txt":"project-request.txt";save.textContent=brief?"Скачать бриф (.txt)":"Скачать текст";
    box.append(mail,save);mail.focus({preventScroll:true});
    f.addEventListener("input",()=>{box.hidden=true;box.replaceChildren();URL.revokeObjectURL(url);previous.delete(f);},{once:true});
  },true);
})();
