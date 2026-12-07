(() => {
  const canvas=document.querySelector('#game'),ctx=canvas.getContext('2d'),arena=document.querySelector('#arena'),mini=document.querySelector('#miniMap'),mctx=mini.getContext('2d'),miniOwner=document.createElement('canvas'),miniOwnerCtx=miniOwner.getContext('2d');
  const W=600,H=400,VIEW_W=120,VIEW_H=80,EMPTY=0,HOME=1,RIVAL=2,grid=new Uint8Array(W*H),land=new Uint8Array(W*H);
  const idx=(x,y)=>y*W+x,inside=(x,y)=>x>=0&&y>=0&&x<W&&y<H;
  const meta=KOREA_MAP_DATA,cache=meta.regions.map(r=>null),byName=Object.fromEntries(meta.regions.map((r,i)=>[r.name,i]));
  const cities=[
    {name:'서울',sub:'서울특별시',regions:['서울특별시']},{name:'인천',sub:'인천광역시',regions:['인천광역시']},{name:'경기',sub:'경기도',regions:['경기도']},{name:'강원',sub:'강원도',regions:['강원도']},{name:'세종',sub:'세종특별자치시',regions:['세종특별자치시']},{name:'대전',sub:'대전광역시',regions:['대전광역시']},{name:'충북',sub:'충청북도',regions:['충청북도']},{name:'충남',sub:'충청남도',regions:['충청남도']},{name:'광주',sub:'광주광역시',regions:['광주광역시']},{name:'전북',sub:'전라북도',regions:['전라북도']},{name:'전남',sub:'전라남도',regions:['전라남도']},{name:'대구',sub:'대구광역시',regions:['대구광역시']},{name:'경북',sub:'경상북도',regions:['경상북도']},{name:'울산',sub:'울산광역시',regions:['울산광역시']},{name:'부산',sub:'부산광역시',regions:['부산광역시']},{name:'경남',sub:'경상남도',regions:['경상남도']},{name:'제주',sub:'제주특별자치도',regions:['제주특별자치도']},{name:'수도권',sub:'서울 · 인천 · 경기',regions:['서울특별시','인천광역시','경기도']},{name:'영남권',sub:'부산 · 대구 · 울산 · 경상',regions:['부산광역시','대구광역시','울산광역시','경상북도','경상남도']},{name:'대한민국',sub:'전국 지도',regions:meta.regions.map(r=>r.name)}
  ];
  let stageIndex=0,unlocked=Math.max(0,Number(localStorage.getItem('paper-io-3-unlocked')||0)),landCount=0,player={x:0,y:0,heading:0,targetHeading:0,fromX:0,fromY:0},rival={x:0,y:0,dir:{x:-1,y:0},next:{x:-1,y:0},fromX:0,fromY:0},trail=[],trailVisual=[],trailStart=null,rivalTrail=[],rivalTrailStart=null,rivalAlive=true,rivalKills=0,respawnAt=0,noticeTimer=0,running=false,lastFrame=0,lastDrawAt=0,accumulator=0,frameTicks=0,geometry=[],landComponents=[],componentAt=new Int32Array(W*H),territoryRevision=0,miniOwnerRevision=-1;
  const $=s=>document.querySelector(s);
  function decodeRegion(i){if(cache[i])return cache[i];const r=meta.regions[i],bin=atob(r.data),pts=[];let o=0;for(const n of r.lens){const p=[];for(let j=0;j<n;j++){const x=bin.charCodeAt(o)|(bin.charCodeAt(o+1)<<8),y=bin.charCodeAt(o+2)|(bin.charCodeAt(o+3)<<8);o+=4;p.push([meta.bounds[0]+x/65535*(meta.bounds[2]-meta.bounds[0]),meta.bounds[1]+y/65535*(meta.bounds[3]-meta.bounds[1])])}pts.push(p)}cache[i]=pts;return pts}
  function projectStage(stage){const names=stage.regions,parts=[];for(const name of names){const i=byName[name];if(i!==undefined)parts.push(...decodeRegion(i))}const lat=parts.flat(),mid=(Math.min(...lat.map(p=>p[1]))+Math.max(...lat.map(p=>p[1])))/2,cos=Math.cos(mid*Math.PI/180),xy=parts.map(r=>r.map(([x,y])=>[x*cos,-y]));let minX=Infinity,minY=Infinity,maxX=-Infinity,maxY=-Infinity;for(const p of xy)for(const [x,y] of p){minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}const scale=Math.min(520/(maxX-minX),340/(maxY-minY)),ox=(W-(maxX-minX)*scale)/2-minX*scale,oy=(H-(maxY-minY)*scale)/2-minY*scale;return xy.map(r=>r.map(([x,y])=>[ox+x*scale,oy+y*scale]))}
  function smoothPath(points,camX,camY,s,round=.075){ctx.beginPath();for(let i=0;i<points.length;i++){const p=points[i],prev=points[(i+points.length-1)%points.length],next=points[(i+1)%points.length],ax=p[0]+(prev[0]-p[0])*round,ay=p[1]+(prev[1]-p[1])*round,bx=p[0]+(next[0]-p[0])*round,by=p[1]+(next[1]-p[1])*round;if(i===0)ctx.moveTo((ax-camX)*s,(ay-camY)*s);else ctx.lineTo((ax-camX)*s,(ay-camY)*s);ctx.quadraticCurveTo((p[0]-camX)*s,(p[1]-camY)*s,(bx-camX)*s,(by-camY)*s)}ctx.closePath()}
  function renderStages(){const host=$('#stageGrid');host.replaceChildren();$('#progressCount').textContent=String(Math.min(unlocked+1,cities.length));cities.forEach((city,i)=>{const open=i<=unlocked,done=i<unlocked,b=document.createElement('button');b.type='button';b.className=`stage-card${done?' done':''}${i===unlocked?' current':''}`;b.disabled=!open;const geo=projectStage(city),minX=Math.min(...geo.flatMap(p=>p.map(q=>q[0]))),maxX=Math.max(...geo.flatMap(p=>p.map(q=>q[0]))),minY=Math.min(...geo.flatMap(p=>p.map(q=>q[1]))),maxY=Math.max(...geo.flatMap(p=>p.map(q=>q[1]))),d=geo.map(p=>p.map((q,j)=>`${j?'L':'M'}${(10+(q[0]-minX)/(maxX-minX||1)*80).toFixed(1)},${(5+(q[1]-minY)/(maxY-minY||1)*52).toFixed(1)}`).join(' ')+' Z').join(' ');b.innerHTML=`<span class="card-top"><span>STAGE ${String(i+1).padStart(2,'0')}</span><span class="card-state">${done?'완료':open?'열림':'잠김'}</span></span><svg viewBox="0 0 100 62" aria-hidden="true"><path d="${d}"/></svg><strong>${city.name}</strong><small>${city.sub}</small>`;if(open)b.addEventListener('click',()=>openStage(i));host.appendChild(b)})}
  function linkIslands(){
    componentAt.fill(-1);
    const groups=[];
    for(let seed=0;seed<land.length;seed++){
      if(!land[seed]||componentAt[seed]>=0)continue;
      const id=groups.length,cells=[seed];
      componentAt[seed]=id;
      let sx=0,sy=0;
      for(let head=0;head<cells.length;head++){
        const n=cells[head],x=n%W,y=(n/W)|0;
        sx+=x;sy+=y;
        const near=[x?n-1:-1,x<W-1?n+1:-1,y?n-W:-1,y<H-1?n+W:-1];
        for(const q of near)if(q>=0&&land[q]&&componentAt[q]<0){componentAt[q]=id;cells.push(q)}
      }
      const cx=sx/cells.length,cy=sy/cells.length;
      let anchor=cells[0],best=Infinity;
      for(const n of cells){const d=((n%W)-cx)**2+(((n/W)|0)-cy)**2;if(d<best){best=d;anchor=n}}
      groups.push({id,cells,size:cells.length,x:anchor%W,y:(anchor/W)|0});
    }
    return groups.sort((a,b)=>b.size-a.size);
  }
  function prepareStage(i){stageIndex=i;geometry=projectStage(cities[i]);const mask=document.createElement('canvas');mask.width=W;mask.height=H;const g=mask.getContext('2d');g.fillStyle='#fff';for(const p of geometry){g.beginPath();p.forEach(([x,y],j)=>j?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}const pixels=g.getImageData(0,0,W,H).data;land.fill(0);grid.fill(EMPTY);landCount=0;for(let j=0;j<land.length;j++)if(pixels[j*4+3]>128){land[j]=1;landCount++}landComponents=linkIslands();trail=[];trailVisual=[];rivalTrail=[];trailStart=null;rivalTrailStart=null;rivalAlive=true;rivalKills=0;$('#rivalKills').textContent='0';$('#ferryButton').disabled=landComponents.length<2;$('#rivalStatus').classList.remove('down');$('#rivalStatus').innerHTML='<i></i>상대 활동 중';const start=findInterior(landComponents[0]?.id);player={x:start.x+.5,y:start.y+.5,heading:0,targetHeading:0,fromX:start.x+.5,fromY:start.y+.5};paintBase(HOME,start.x,start.y,11);const enemy=findFarthest(start);rival={x:enemy.x,y:enemy.y,dir:{x:1,y:0},next:{x:1,y:0},fromX:enemy.x,fromY:enemy.y};paintBase(RIVAL,enemy.x,enemy.y,9);territoryRevision++;$('#cityTitle').textContent=cities[i].name;$('#stageKicker').textContent=`STAGE ${String(i+1).padStart(2,'0')} · ${cities[i].sub}`;$('#coverageText').textContent=`${coverage()}%`;$('#coverageFill').style.width=`${coverage()}%`;$('#completePanel').hidden=true;running=true;lastFrame=0;lastDrawAt=0;accumulator=0;frameTicks=0;draw(1);requestAnimationFrame(frame)}
  function findInterior(component=-1){let best=null,dist=Infinity;for(let y=0;y<H;y+=2)for(let x=0;x<W;x+=2)if(land[idx(x,y)]&&(component<0||componentAt[idx(x,y)]===component)){const d=(x-W/2)**2+(y-H/2)**2;if(d<dist){best={x,y};dist=d}}if(best)return best;return{x:Math.floor(W/2),y:Math.floor(H/2)}}
  function findFarthest(start){let best={x:start.x,y:start.y},dist=-1;for(let y=0;y<H;y+=3)for(let x=0;x<W;x+=3)if(land[idx(x,y)]&&componentAt[idx(x,y)]===landComponents[0]?.id&&grid[idx(x,y)]!==HOME){const d=(x-start.x)**2+(y-start.y)**2;if(d>dist){best={x,y};dist=d}}return best}
  function paintBase(owner,cx,cy,r){for(let y=Math.max(0,cy-r);y<=Math.min(H-1,cy+r);y++)for(let x=Math.max(0,cx-r);x<=Math.min(W-1,cx+r);x++)if(land[idx(x,y)]&&(x-cx)**2+(y-cy)**2<=r*r)grid[idx(x,y)]=owner}
  function coverage(){let n=0;for(let i=0;i<grid.length;i++)if(land[i]&&grid[i]===HOME)n++;return landCount?Math.floor(n/landCount*100):0}
  function camera(){const r=arena.getBoundingClientRect(),s=Math.min(r.width/VIEW_W,r.height/VIEW_H),vw=r.width/s,vh=r.height/s;return{s,vw,vh,x:Math.max(0,Math.min(W-vw,player.x-vw/2)),y:Math.max(0,Math.min(H-vh,player.y-vh/2)),w:r.width,h:r.height}}
  function draw(alpha=1){const c=camera(),{s,x:cx,y:cy,w,h}=c;ctx.clearRect(0,0,w,h);ctx.fillStyle='#e5eceb';ctx.fillRect(0,0,w,h);ctx.save();for(const p of geometry){smoothPath(p,cx,cy,s,.018);ctx.fillStyle='#d8e1d6';ctx.fill()}ctx.save();ctx.fillStyle='#a8c0ad';drawOwner(HOME,cx,cy,s);if(rivalAlive){ctx.fillStyle='#c69b88';drawOwner(RIVAL,cx,cy,s);drawPath(rivalTrail,rivalTrailStart,rival,cx,cy,s,'#987364',1)}drawSmoothTrail(cx,cy,s);ctx.restore();for(const p of geometry){smoothPath(p,cx,cy,s,.018);ctx.strokeStyle='#687d6d';ctx.lineWidth=2;ctx.stroke()}drawToken(player,cx,cy,s,'#526d5c',alpha);if(rivalAlive)drawToken(rival,cx,cy,s,'#986f60',1);ctx.restore();drawMiniMap()}
  function drawPath(path,start,p,cx,cy,s,color,alpha){if(!path.length)return;ctx.beginPath();ctx.moveTo((start[0]-cx)*s,(start[1]-cy)*s);for(const [x,y] of path)ctx.lineTo((x+.5-cx)*s,(y+.5-cy)*s);ctx.lineTo((p.fromX+(p.x-p.fromX)*alpha+.5-cx)*s,(p.fromY+(p.y-p.fromY)*alpha+.5-cy)*s);ctx.strokeStyle=color;ctx.lineWidth=Math.max(1.5,s*.38);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
  function drawSmoothTrail(cx,cy,s){if(trailVisual.length<2)return;ctx.beginPath();ctx.moveTo((trailVisual[0][0]-cx)*s,(trailVisual[0][1]-cy)*s);for(let i=1;i<trailVisual.length-1;i++){const p=trailVisual[i],n=trailVisual[i+1],mx=(p[0]+n[0])/2,my=(p[1]+n[1])/2;ctx.quadraticCurveTo((p[0]-cx)*s,(p[1]-cy)*s,(mx-cx)*s,(my-cy)*s)}const last=trailVisual[trailVisual.length-1];ctx.lineTo((last[0]-cx)*s,(last[1]-cy)*s);ctx.strokeStyle='#596d60';ctx.lineWidth=Math.max(2,s*.42);ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()}
  function drawToken(p,cx,cy,s,color,alpha){const x=(p.fromX+(p.x-p.fromX)*alpha+.5-cx)*s,y=(p.fromY+(p.y-p.fromY)*alpha+.5-cy)*s;ctx.fillStyle=color;ctx.beginPath();ctx.arc(x,y,Math.max(3,s*.27),0,Math.PI*2);ctx.fill();ctx.fillStyle='#f7f5ee';ctx.beginPath();ctx.arc(x,y,Math.max(1.3,s*.09),0,Math.PI*2);ctx.fill()}
  function drawOwner(owner,cx,cy,s){const edges=[],starts=new Map(),has=(x,y)=>inside(x,y)&&grid[idx(x,y)]===owner,add=(x1,y1,x2,y2)=>{const e={x1,y1,x2,y2,used:false},k=x1+','+y1;edges.push(e);if(!starts.has(k))starts.set(k,[]);starts.get(k).push(e)};for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(has(x,y)){if(!has(x,y-1))add(x,y,x+1,y);if(!has(x+1,y))add(x+1,y,x+1,y+1);if(!has(x,y+1))add(x+1,y+1,x,y+1);if(!has(x-1,y))add(x,y+1,x,y)}const dir=e=>e.x2-e.x1===1?0:e.y2-e.y1===1?1:e.x2-e.x1===-1?2:3;for(const first of edges){if(first.used)continue;const points=[[first.x1,first.y1]];let e=first,guard=0;while(e&&!e.used&&guard++<=edges.length){e.used=true;points.push([e.x2,e.y2]);if(e.x2===first.x1&&e.y2===first.y1)break;const choices=(starts.get(e.x2+','+e.y2)||[]).filter(n=>!n.used);if(!choices.length){e=null;break}const d=dir(e),turn=n=>(dir(n)-d+4)%4,rank=t=>t===1?0:t===0?1:t===3?2:3;choices.sort((a,b)=>rank(turn(a))-rank(turn(b)));e=choices[0]}if(points.length<5)continue;points.pop();ctx.beginPath();for(let i=0;i<points.length;i++){const p=points[i],a=points[(i+points.length-1)%points.length],b=points[(i+1)%points.length],t=.21,ax=p[0]+(a[0]-p[0])*t,ay=p[1]+(a[1]-p[1])*t,bx=p[0]+(b[0]-p[0])*t,by=p[1]+(b[1]-p[1])*t;if(i===0)ctx.moveTo((ax-cx)*s,(ay-cy)*s);else ctx.lineTo((ax-cx)*s,(ay-cy)*s);ctx.quadraticCurveTo((p[0]-cx)*s,(p[1]-cy)*s,(bx-cx)*s,(by-cy)*s)}ctx.closePath();ctx.fill()}}
  function drawMiniMap(){
    const w=mini.clientWidth,h=mini.clientHeight;
    if(!w||!h)return;
    const d=devicePixelRatio||1;
    if(mini.width!==Math.round(w*d)||mini.height!==Math.round(h*d)){
      mini.width=Math.round(w*d);mini.height=Math.round(h*d);
      mctx.setTransform(d,0,0,d,0,0);
    }
    if(miniOwner.width!==Math.round(w*d)||miniOwner.height!==Math.round(h*d)){
      miniOwner.width=Math.round(w*d);miniOwner.height=Math.round(h*d);
      miniOwnerRevision=-1;
    }
    mctx.clearRect(0,0,w,h);
    const pts=geometry.flat(),minX=Math.min(...pts.map(p=>p[0])),maxX=Math.max(...pts.map(p=>p[0])),minY=Math.min(...pts.map(p=>p[1])),maxY=Math.max(...pts.map(p=>p[1]));
    const s=Math.min((w-14)/(maxX-minX),(h-14)/(maxY-minY)),ox=(w-(maxX-minX)*s)/2-minX*s,oy=(h-(maxY-minY)*s)/2-minY*s;
    for(const p of geometry){
      mctx.beginPath();p.forEach(([x,y],i)=>i?mctx.lineTo(ox+x*s,oy+y*s):mctx.moveTo(ox+x*s,oy+y*s));
      mctx.closePath();mctx.fillStyle='#d8e1d6';mctx.fill();
    }
    if(miniOwnerRevision!==territoryRevision){
      miniOwnerCtx.setTransform(d,0,0,d,0,0);
      miniOwnerCtx.clearRect(0,0,w,h);
      for(let y=0;y<H;y++){
        let x=0;
        while(x<W){
          const owner=grid[idx(x,y)];
          if(owner!==HOME&&owner!==RIVAL){x++;continue}
          const start=x;
          while(x<W&&grid[idx(x,y)]===owner)x++;
          miniOwnerCtx.fillStyle=owner===HOME?'#a8c0ad':'#c69b88';
          miniOwnerCtx.fillRect(ox+start*s,oy+y*s,Math.max(.7,(x-start)*s),Math.max(.7,s));
        }
      }
      miniOwnerRevision=territoryRevision;
    }
    mctx.drawImage(miniOwner,0,0,w,h);
    mctx.strokeStyle='#9aa99d';mctx.lineWidth=.7;
    for(const p of geometry){
      mctx.beginPath();p.forEach(([x,y],i)=>i?mctx.lineTo(ox+x*s,oy+y*s):mctx.moveTo(ox+x*s,oy+y*s));
      mctx.closePath();mctx.stroke();
    }
    const c=camera(),rx=ox+c.x*s,ry=oy+c.y*s,rw=c.vw*s,rh=c.vh*s;
    mctx.strokeStyle='#718779';mctx.lineWidth=1;mctx.strokeRect(rx,ry,rw,rh);
    mctx.fillStyle='#526d5c';mctx.beginPath();mctx.arc(ox+player.x*s,oy+player.y*s,2.5,0,Math.PI*2);mctx.fill();
    if(rivalAlive){mctx.fillStyle='#986f60';mctx.beginPath();mctx.arc(ox+rival.x*s,oy+rival.y*s,2.2,0,Math.PI*2);mctx.fill()}
    const pct=coverage();$('#miniCoverage').textContent=pct+'%';$('#miniCoverageFill').style.width=pct+'%';
  }  function ferryIsland(){
    if(!running||landComponents.length<2)return;
    if(trail.length){announce('선을 닫은 다음 배를 탈 수 있어요');return}
    const cell=idx(Math.floor(player.x),Math.floor(player.y)),currentId=componentAt[cell];
    const current=Math.max(0,landComponents.findIndex(c=>c.id===currentId));
    const target=landComponents[(current+1)%landComponents.length];
    player.x=target.x+.5;player.y=target.y+.5;player.fromX=player.x;player.fromY=player.y;
    player.heading=0;player.targetHeading=0;
    if(!target.cells.some(n=>grid[n]===HOME)){paintBase(HOME,target.x,target.y,6);territoryRevision++;announce('섬에 도착했어요. 새 영토를 시작해 보세요')}
    else announce('배를 타고 다른 섬으로 이동했어요');
    const pct=coverage();$('#coverageText').textContent=pct+'%';$('#coverageFill').style.width=pct+'%';
    draw(1);
  }  function setHeading(x,y){if(x||y)player.targetHeading=Math.atan2(y,x)}
  function angleStep(from,to,max){const delta=((to-from+Math.PI*3)%(Math.PI*2))-Math.PI;return from+Math.max(-max,Math.min(max,delta))}
  function movePlayer(dt){player.heading=angleStep(player.heading,player.targetHeading,6.5*dt);const vx=Math.cos(player.heading),vy=Math.sin(player.heading),distance=17*dt,parts=Math.max(1,Math.ceil(distance/.16)),sx=distance/parts;for(let i=0;i<parts;i++){const ox=player.x,oy=player.y;let nx=ox+vx*sx,ny=oy+vy*sx,cx=Math.floor(nx),cy=Math.floor(ny);if(!inside(cx,cy)||!land[idx(cx,cy)]){let bestDot=-Infinity,bestAngle=null,bestX=ox,bestY=oy;for(let k=0;k<64;k++){const a=k*Math.PI/32,tx=ox+Math.cos(a)*sx,ty=oy+Math.sin(a)*sx,txc=Math.floor(tx),tyc=Math.floor(ty);if((txc===Math.floor(ox)&&tyc===Math.floor(oy))||!inside(txc,tyc)||!land[idx(txc,tyc)])continue;const dot=Math.cos(a)*vx+Math.sin(a)*vy;if(dot>bestDot){bestDot=dot;bestAngle=a;bestX=tx;bestY=ty}}if(bestAngle===null)continue;nx=bestX;ny=bestY;player.heading=bestAngle}player.fromX=ox;player.fromY=oy;player.x=nx;player.y=ny;if(cx!==Math.floor(ox)||cy!==Math.floor(oy)){if(rivalAlive&&((cx===Math.floor(rival.x)&&cy===Math.floor(rival.y))||rivalTrail.some(q=>q[0]===cx&&q[1]===cy)))killRival();const n=idx(cx,cy);if(grid[n]===HOME){if(trail.length)claimPlayer();continue}if(trail.some(q=>q[0]===cx&&q[1]===cy)){claimPlayer();continue}if(!trailStart){trailStart=[ox,oy];trailVisual=[trailStart]}if(!trail.some(q=>q[0]===cx&&q[1]===cy))trail.push([cx,cy])}if(trailStart&&(!trailVisual.length||Math.hypot(player.x-trailVisual[trailVisual.length-1][0],player.y-trailVisual[trailVisual.length-1][1])>.24))trailVisual.push([player.x,player.y])}}
  function stepRival(){const dirs=[rival.dir,{x:0,y:1},{x:0,y:-1},{x:1,y:0},{x:-1,y:0}],d=rival.next;let nx=rival.x+d.x,ny=rival.y+d.y;if(!inside(nx,ny)||!land[idx(nx,ny)]){rival.next=dirs[Math.floor(Math.random()*dirs.length)];return}if(trail.some(q=>q[0]===nx&&q[1]===ny)){trail=[];trailVisual=[];trailStart=null;announce('상대가 내 선을 끊었어요')}rival.dir=d;rival.fromX=rival.x;rival.fromY=rival.y;rival.x=nx;rival.y=ny;if(grid[idx(nx,ny)]===RIVAL){if(rivalTrail.length)claimRival();return}if(rivalTrail.some(q=>q[0]===nx&&q[1]===ny)){claimRival();return}if(!rivalTrailStart)rivalTrailStart=[rival.fromX+.5,rival.fromY+.5];rivalTrail.push([nx,ny]);if(rivalTrail.length>150){rivalTrail=[];rivalTrailStart=null;rival.next=dirs[Math.floor(Math.random()*dirs.length)]}else if(Math.random()<.03)rival.next=dirs[Math.floor(Math.random()*dirs.length)]}
  function announce(message){const el=$('#gameNotice');el.textContent=message;el.classList.add('show');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>el.classList.remove('show'),1700)}
  function killRival(){if(!rivalAlive)return;for(let i=0;i<grid.length;i++)if(grid[i]===RIVAL)grid[i]=HOME;rivalTrail=[];rivalTrailStart=null;rivalAlive=false;respawnAt=performance.now()+1700;rivalKills++;territoryRevision++;$('#rivalKills').textContent=String(rivalKills);$('#rivalStatus').classList.add('down');$('#rivalStatus').innerHTML='<i></i>상대 정비 중';const pct=coverage();$('#coverageText').textContent=pct+'%';$('#coverageFill').style.width=pct+'%';announce('상대 영토를 차지했어요!');if(pct===100)completeStage()}
  function respawnRival(){const pos=findFarthest(player);rival={x:pos.x,y:pos.y,dir:{x:-1,y:0},next:{x:-1,y:0},fromX:pos.x,fromY:pos.y};paintBase(RIVAL,pos.x,pos.y,9);rivalAlive=true;$('#rivalStatus').classList.remove('down');$('#rivalStatus').innerHTML='<i></i>상대 복귀';announce('상대가 다시 들어왔어요')}
  function floodOutside(blocked){const seen=new Uint8Array(grid.length),q=[],add=(x,y)=>{const n=idx(x,y);if(!seen[n]&&!blocked(n)){seen[n]=1;q.push(n)}};for(let x=0;x<W;x++){add(x,0);add(x,H-1)}for(let y=0;y<H;y++){add(0,y);add(W-1,y)}for(let i=0;i<q.length;i++){const n=q[i],x=n%W,y=Math.floor(n/W);if(x)add(x-1,y);if(x<W-1)add(x+1,y);if(y)add(x,y-1);if(y<H-1)add(x,y+1)}return seen}
  function claimPlayer(){for(const [x,y] of trail)if(inside(x,y))grid[idx(x,y)]=HOME;trail=[];trailVisual=[];trailStart=null;const outside=floodOutside(n=>grid[n]===HOME);for(let i=0;i<grid.length;i++)if(land[i]&&!outside[i])grid[i]=HOME;territoryRevision++;const pct=coverage();$('#coverageText').textContent=`${pct}%`;$('#coverageFill').style.width=`${pct}%`;if(pct===100)completeStage()}
  function claimRival(){for(const [x,y] of rivalTrail)if(inside(x,y)&&grid[idx(x,y)]===EMPTY)grid[idx(x,y)]=RIVAL;rivalTrail=[];rivalTrailStart=null;const outside=floodOutside(n=>grid[n]===RIVAL||grid[n]===HOME);for(let i=0;i<grid.length;i++)if(land[i]&&!outside[i]&&grid[i]===EMPTY)grid[i]=RIVAL;territoryRevision++}
  function completeStage(){running=false;unlocked=Math.max(unlocked,Math.min(stageIndex+1,cities.length-1));localStorage.setItem('paper-io-3-unlocked',String(unlocked));$('#completeTitle').textContent=`${cities[stageIndex].name} 전체를 확보했어요.`;$('#completeCopy').textContent=stageIndex===cities.length-1?'스무 개 지도를 모두 완성했습니다.':'다음 지도가 열렸습니다.';$('#nextStageButton').textContent=stageIndex===cities.length-1?'지도 목록으로':'다음 스테이지 →';$('#completePanel').hidden=false}
  function openStage(i){if(i>unlocked)return;$('#selectionScreen').hidden=true;$('#gameScreen').hidden=false;$('#menuButton').hidden=false;prepareStage(i);resize()}
  function menu(){running=false;$('#selectionScreen').hidden=false;$('#gameScreen').hidden=true;$('#menuButton').hidden=true;renderStages()}
  function frame(now){if(!running)return;if(!lastFrame)lastFrame=now;accumulator+=Math.min(now-lastFrame,40);lastFrame=now;const pace=16;while(accumulator>=pace&&running){movePlayer(pace/1000);frameTicks++;if(running&&rivalAlive&&frameTicks%7===0)stepRival();if(running&&!rivalAlive&&now>=respawnAt)respawnRival();accumulator-=pace}if(now-lastDrawAt>=33){draw(Math.min(1,accumulator/pace));lastDrawAt=now}if(running)requestAnimationFrame(frame)}
  function resize(){if($('#gameScreen').hidden)return;const r=arena.getBoundingClientRect(),d=devicePixelRatio||1;canvas.width=r.width*d;canvas.height=r.height*d;ctx.setTransform(d,0,0,d,0,0);draw(1);drawMiniMap()}
  $('#nextStageButton').type='button';$('#nextStageButton').addEventListener('click',()=>{if(stageIndex===cities.length-1)menu();else{unlocked=Math.max(unlocked,stageIndex+1);localStorage.setItem('paper-io-3-unlocked',String(unlocked));prepareStage(stageIndex+1)}});$('#leaveStageButton').addEventListener('click',menu);$('#ferryButton').addEventListener('click',ferryIsland);$('#menuButton').addEventListener('click',menu);$('#brandHome').addEventListener('click',e=>{e.preventDefault();menu()});window.addEventListener('keydown',e=>{const d={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}[e.key]||{ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]}[e.key.toLowerCase()];if(!$('#gameScreen').hidden&&e.key.toLowerCase()==='f'){e.preventDefault();ferryIsland();return}if(d&&!$('#gameScreen').hidden){e.preventDefault();setHeading(d[0],d[1])}});arena.addEventListener('pointerdown',e=>{if(e.target.closest('button'))return;arena._swipe={x:e.clientX,y:e.clientY};arena.setPointerCapture(e.pointerId)});arena.addEventListener('pointerup',e=>{const p=arena._swipe;if(!p)return;const dx=e.clientX-p.x,dy=e.clientY-p.y;if(Math.hypot(dx,dy)>8)setHeading(dx,dy);arena._swipe=null});document.querySelectorAll('.mobile-controls button').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();const dirs={up:[0,-1],down:[0,1],left:[-1,0],right:[1,0]},d=dirs[b.dataset.direction];setHeading(d[0],d[1])}));const joystick=$('#joystick'),knob=$('#joystickKnob');let joyPointer=null;function steer(e){const r=joystick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),len=Math.hypot(dx,dy),max=r.width*.34,k=len>max?max/len:1,x=dx*k,y=dy*k;knob.style.transform='translate('+x+'px,'+y+'px)';if(len>4)setHeading(dx,dy)}joystick.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joystick.setPointerCapture(e.pointerId);steer(e)});joystick.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)steer(e)});joystick.addEventListener('pointerup',e=>{if(e.pointerId===joyPointer){joyPointer=null;knob.style.transform='translate(0,0)'}});joystick.addEventListener('pointercancel',()=>{joyPointer=null;knob.style.transform='translate(0,0)'});window.addEventListener('resize',resize);renderStages();
})();
