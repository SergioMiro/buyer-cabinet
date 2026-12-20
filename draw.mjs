const paths={
  down:'M6 9l6 6 6-6',copy:'M8 8h12v13H8z M15 5V3H3v12h2',
  switch:'M4 7h16M4 17h16 M9 4v6M16 14v6',search:'M17 17l4 4 M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 1 1 15 0',
  close:'M6 6l12 12M6 18 18 6',reset:'M3 5v6h6 M3.5 10A9 9 0 1 1 6 19',
  ok:'m5 12 4 4L19 6',download:'M12 3v12M7 10l5 5 5-5M4 15v5h16v-5',
  doc:'M5 2h9l5 5v15H5z M14 2v6h5 M9 12h6M9 16h4',
  clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0 M12 7v5l3 2',
  right:'m9 6 6 6-6 6',building:'M4 21V3h11v18M15 9h5v12M2 21h20M8 7h3M8 11h3M8 15h3',
  truck:'M2 17V5h12v12H8m-6 0h2M14 9h4l4 4v4h-2m-4 0h-2M8 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0M20 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0',
  arrow:'M3 12h17m-6-6 6 6-6 6'
}
export const icon=name=>'<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[name]+'"/></svg>'

// Draw each fitting in section, with a ribbed socket and an open end.
export function productArt(id){
 const k='p'+id, paint='url(#'+k+')'
 const tube=(x,y,w,h,angle=0,cap=false)=>'<g transform="translate('+x+' '+y+') rotate('+angle+')"><rect width="'+w+'" height="'+h+'" y="'+(-h/2)+'" rx="1.8" fill="'+paint+'"/><ellipse rx="'+h*.24+'" ry="'+h*.5+'" fill="#bf522d"/><rect x="'+(w-9)+'" y="'+(-h*.59)+'" width="10" height="'+h*1.18+'" rx="1.6" fill="'+paint+'"/><ellipse cx="'+w+'" rx="'+h*.265+'" ry="'+h*.59+'" fill="#ed7c44" stroke="#a44527"/><ellipse cx="'+w+'" rx="'+h*.2+'" ry="'+h*.48+'" fill="'+(cap?'#dd642e':'#713622')+'"/><path d="M'+(w-7)+' '+(-h*.48)+'v'+(h*.96)+'" stroke="#943519" opacity=".46"/></g>'
 let shape=tube(9,43,47,16,-28)
 if(id===2)shape=tube(13,41,39,18,-29)
 if(id===8)shape=tube(9,43,46,23,-30)
 if(id===3||id===4)shape=tube(11,44,24,19,-12)+tube(30,40,25,19,id===3?-57:-97)
 if(id===5||id===10)shape=tube(8,46,49,id===10?22:18,-22)+tube(29,38,26,15,-72)
 if(id===6||id===7)shape=tube(id===6?18:23,39,id===6?30:19,27,-25,id===7)
 if(id===9)shape=tube(7,42,51,16,-22)+'<g transform="rotate(-22 32 32)"><rect x="19" y="18" width="27" height="29" rx="6" fill="#d96229"/><rect x="18" y="15" width="29" height="10" rx="3" fill="#3f3e38"/><rect x="25" y="12" width="15" height="4" fill="#c94829"/></g>'
 return '<svg class="art" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="'+k+'" x2="0" y2="1"><stop stop-color="#c5592b"/><stop offset=".27" stop-color="#ffa568"/><stop offset=".6" stop-color="#ee7234"/><stop offset="1" stop-color="#a63e21"/></linearGradient></defs><ellipse fill="#724b2d" opacity=".09" cx="31" cy="52" rx="22" ry="4"/>'+shape+'</svg>'
}
