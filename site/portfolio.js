(() => {
  'use strict';
  const $ = selector => document.querySelector(selector);
  const all = selector => Array.from(document.querySelectorAll(selector));
  const labels = {
    pt: {
      skip:'Ir para o conteúdo', expertise:'Tecnologias', role:'Engenheiro de Software Full Stack',
      specialty:'Arquitetura de software e IA aplicada', see:'Ver projetos', cv:'Currículo (PDF)',
      country:'Brasil', terrain:'Ver em linhas', solid:'Ver em cores', write:'Fale comigo',
      projects:'Projetos', projectsTitle:'Projetos em destaque', moreWork:'Outros exemplos técnicos',
      fraternaStory:'A Fraterna reúne a gestão financeira de escolas e turmas, a venda de ingressos por Pix e o Bazar, marketplace da comunidade em desenvolvimento. Tesoureiros acompanham contribuições e pendências, registram despesas com comprovantes e fecham o mês com relatórios para as famílias.',
      pulseStory:'O Pulse extrai dados de notas fiscais para o inventário de carbono. O analista confere cada valor no documento original antes do cálculo das emissões. Um assistente de IA ajuda a consultar o inventário e localizar as evidências de cada lançamento.',
      fraternaTools:'Next.js · TypeScript · PostgreSQL · Pix',
      pulseTools:'Node.js · PostgreSQL · Assistente de IA',
      download:'Baixar currículo', hello:'Contato',
      copy:'Copiar e-mail', copied:'E-mail copiado', send:'Abrir no e-mail', top:'Voltar ao início',
      source:'Relevo de Florianópolis · Mapzen, SRTM', prev:'Recomendação anterior', next:'Próxima recomendação',
      hint:'Relevo estilizado da Ilha de Santa Catarina. Alternar entre linhas e cores.',
      again:'Tentar novamente', failed:'Não foi possível carregar a experiência profissional.'
    },
    en: {
      skip:'Skip to content', expertise:'Technologies', role:'Full Stack Software Engineer',
      specialty:'Software architecture and applied AI', see:'View projects', cv:'Résumé (PDF)',
      country:'Brazil', terrain:'Line view', solid:'Colour view', write:'Get in touch',
      projects:'Projects', projectsTitle:'Selected projects', moreWork:'More engineering examples',
      fraternaStory:'Fraterna combines school finances and ticket sales via Pix. Its community marketplace, Bazar, is in development. Treasurers track contributions and outstanding payments, attach receipts to expenses and close the books each month with reports for families.',
      pulseStory:'Pulse extracts data from invoices for carbon inventories. Analysts verify each value on the original page before calculating emissions. An AI assistant helps them explore the inventory and find supporting documents for individual entries.',
      fraternaTools:'Next.js · TypeScript · PostgreSQL · Pix',
      pulseTools:'Node.js · PostgreSQL · AI assistant',
      download:'Download résumé', hello:'Contact',
      copy:'Copy email', copied:'Email copied', send:'Open in email app', top:'Back to top',
      source:'Florianópolis terrain · Mapzen, SRTM', prev:'Previous recommendation',next:'Next recommendation',
      hint:'Stylised terrain of Santa Catarina Island. Switch between lines and colour.',
      again:'Try again', failed:'Professional experience could not be loaded.'
    }
  };
  // Public examples refer to the existing work descriptions.
  const topics = [
    {
      names:['Aplicações web','Web applications'],
      question:['Como transformar feedback em informação para gestores?','How can employee feedback help managers spot a problem?'],
      detail:['Na Wrky, as respostas dos colaboradores alimentam relatórios de engajamento e retenção. A aplicação reúne dados do backend e apresenta tendências para que os gestores identifiquem onde investigar.',
        'At Wrky, employee feedback feeds engagement and retention reports. The application brings together data from the backend and shows managers trends they can investigate.'],
      tools:['TypeScript','JavaScript','Node.js','APIs'],company:'Wrky'
    },
    {
      names:['Cloud e entrega contínua','Cloud and delivery'],
      question:['Como levar uma mudança do código à produção?','How does a change get from code to production?'],
      detail:['Na PES, o trabalho reuniu desenvolvimento de interfaces e serviços, testes automatizados e documentação. A integração e a entrega contínuas fizeram parte do processo de publicação das aplicações.',
        'At PES, development covered interfaces, services, automated testing and documentation. Continuous integration and delivery supported the release of web applications.'],
      tools:['PHP','Laravel','Vue.js','MySQL','Docker','Azure DevOps','AWS'],company:'PES'
    }
  ];
  function element(tag, text, cls) {
    const node=document.createElement(tag);
    if(text!==undefined) node.textContent=text;
    if(cls) node.className=cls;
    return node;
  }
  const icon = name => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const use = document.createElementNS(svg.namespaceURI,'use');
    use.setAttribute('href','#'+name);
    svg.setAttribute('aria-hidden','true');
    svg.append(use);
    return svg;
  };
  let language, profile, tab=0, quote=0, copyTimer;
  const preferred=new URLSearchParams(location.search).get('lang');
  try {language=localStorage.getItem('language')} catch {}
  if(['en','pt'].includes(preferred)) language=preferred;
  if(!['en','pt'].includes(language)) language=navigator.language.startsWith('pt')?'pt':'en';
  const i18n=()=>({...labels[language],...profile?.[language]?.ui?.navigation});
  const clock=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit'});
  const tick=()=>{$('time').textContent=clock.format(new Date())};
  tick();
  setInterval(tick,15000);
  const terrainLabel=()=>{
    $('#terrain span').textContent=$('#terrain').getAttribute('aria-pressed')==='true'?labels[language].solid:labels[language].terrain;
  };
  new MutationObserver(terrainLabel).observe($('#terrain'),{attributes:true,attributeFilter:['aria-pressed']});
  function setMenu(open) {
    $('.bar').classList.toggle('open',open);
    $('#menu').setAttribute('aria-expanded',String(open));
    if(open) $('#nav a').focus({preventScroll:true});
  }
  $('#menu').onclick=()=>setMenu(!$('.bar').classList.contains('open'));
  document.addEventListener('click',e=>{if(!e.target.closest('#menu'))setMenu(false)});
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape' && $('.bar').classList.contains('open')){setMenu(false);$('#menu').focus()}
  });
  function renderExample() {
    const index=language==='pt'?0:1;
    const active=topics[tab], dest=$('#examples');
    all('#topics button').forEach((button,i)=>button.setAttribute('aria-pressed',String(tab===i)));
    const tools=element('ul');
    active.tools.forEach(name=>tools.append(element('li',name)));
    const link=element('a',active.company,'textlink');
    const idx=profile[language].resume.work.findIndex(w=>w.company.startsWith(active.company));
    link.href='#work-'+idx;
    link.append(icon('down'));
    link.onclick=()=>{document.getElementById('work-'+idx).open=true};
    dest.replaceChildren(element('h3',active.question[index]),element('p',active.detail[index]),tools,link);
  }
  function renderJobs(resume) {
    const open=new Set(all('#jobs details[open]').map(d=>d.id));
    if(!$('#jobs').childElementCount)open.add('work-0');
    const jobs=resume.work.map((work,i)=>{
      const row=element('details');
      row.id='work-'+i;
      row.open=open.has(row.id)||row.id==location.hash.slice(1);
      const head=element('summary');
      head.append(element('span',work.company,'organization'),element('span',work.title,'position'),element('span',work.years,'period'),icon('plus'));
      const text=element('div',undefined,'job-description');
      text.append(element('p',work.description),element('p',work.stack,'stack'));
      if(work.url){
        const link=element('a',new URL(work.url).hostname.replace(/^www\./,''),'textlink');
        link.href=work.url;link.rel='noreferrer';link.target='_blank';link.append(icon('arrow'));text.append(link);
      }
      row.append(head,text);
      return row;
    });
    $('#jobs').replaceChildren(...jobs);
    const degree=resume.education[0];
    $('#school').replaceChildren(element('strong',degree.degree),element('p',degree.school+' · '+degree.graduated),element('p',degree.description));
  }
  function renderQuote(step=0) {
    if(!profile)return;
    const quotes=profile[language].recommendations.recommendations;
    quote=(quote+step+quotes.length)%quotes.length;
    const item=quotes[quote];
    const [name,...role]=item.user.split(' - ');
    $('blockquote').textContent='“'+item.text+'”';
    $('figcaption').replaceChildren(element('strong',name),element('span',role.join(' - ')));
  }
  $('#next').onclick=()=>renderQuote(1);
  $('#prev').onclick=()=>renderQuote(-1);
  function render() {
    const data=profile?.[language];
    const ui={...data?.ui,...i18n()};
    document.documentElement.lang=language==='pt'?'pt-BR':'en';
    all('[data-i]').forEach(el=>{if(ui[el.dataset.i]) el.textContent=ui[el.dataset.i]});
    all('[data-lang]').forEach(el=>el.setAttribute('aria-pressed',String(el.dataset.lang===language)));
    $('#prev').setAttribute('aria-label',ui.prev);
    $('#next').setAttribute('aria-label',ui.next);
    $('#terrain').title=ui.hint;
    terrainLabel();
    if(!data)return;
    document.title=data.meta.title;
    $('meta[name="description"]').content=data.meta.description;
    $('meta[property="og:title"]').content=data.meta.title;
    $('meta[property="og:description"]').content=data.meta.description;
    $('#bio').textContent=data.main.bio;
    $('#invitation').textContent=data.main.contactmessage;
    $('#topics').setAttribute('aria-label',ui.expertise);
    $('#topics').replaceChildren(...topics.map((topic,i)=>{
      const button=element('button',topic.names[language==='pt'?0:1]);
      button.append(icon('arrow'));
      button.setAttribute('aria-controls','examples');
      button.onclick=()=>{tab=i;renderExample()};
      return button;
    }));
    renderJobs(data.resume);
    renderExample();
    renderQuote();
  }
  all('[data-lang]').forEach(btn=>btn.onclick=()=>{
    language=btn.dataset.lang;
    try {localStorage.setItem('language',language)} catch {}
    if(preferred) {
      const url=new URL(location.href);url.searchParams.set('lang',language);history.replaceState(null,'',url);
    }
    render();
  });
  if(navigator.clipboard)$('#copy').hidden=false;
  $('#copy').onclick=async()=>{
    try{
      await navigator.clipboard.writeText($('.email').textContent);
      $('#copy').textContent=labels[language].copied;
      clearTimeout(copyTimer);
      copyTimer=setTimeout(()=>$('#copy').textContent=labels[language].copy,2000);
    }catch{
      const range=document.createRange();range.selectNodeContents($('.email'));
      getSelection().removeAllRanges();getSelection().addRange(range);
      $('#copy').textContent='Ctrl+C / ⌘C';
    }
  };
  $('#contactForm').addEventListener('submit',e=>{
    e.preventDefault();
    const body=$('#contactName').value+' ('+$('#contactEmail').value+')\n\n'+$('#contactMessage').value;
    location.href=$('.email').href+'?subject='+encodeURIComponent($('#contactSubject').value)+'&body='+encodeURIComponent(body);
  });
  render();
  fetch('/resumeData.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}).then(data=>{
    profile=data;
    render();
    if(location.hash)requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({behavior:'instant'}));
  }).catch(()=>{
    const retry=element('button',labels[language].again,'textlink');
    retry.onclick=()=>location.reload();
    $('#bio').replaceChildren(labels[language].failed+' ',retry);
    for(const id of ['more-work','resume','recommendations'])document.getElementById(id).hidden=true;
  });
})();

