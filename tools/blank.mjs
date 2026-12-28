import * as X from 'docx'; import fs from 'fs'
const f='Calibri', h=(size,color,before,after,extra={})=>({run:{font:f,size,color,bold:true,...extra},paragraph:{spacing:{before,after},keepNext:true}})
const lvl=(format,text)=>[0,1,2,3].map(l=>({level:l,format:Array.isArray(format)?format[l%3]:format,text:typeof text==='string'?text:text(l),alignment:X.AlignmentType.LEFT,style:{paragraph:{indent:{left:720*(l+1),hanging:360}}}}))
const d=new X.Document({creator:'',styles:{default:{document:{run:{font:f,size:22,language:{value:'es-ES'}},paragraph:{spacing:{after:160,line:259}}},
 title:{run:{font:f,size:52,color:'14241E'},paragraph:{spacing:{after:120}}},heading1:h(32,'1B6A53',360,120),heading2:h(26,'1B6A53',240,80),heading3:h(24,'205445',200,60)},
 paragraphStyles:[{id:'Subtitle',name:'Subtitle',basedOn:'Normal',next:'Normal',quickFormat:true,run:{size:28,color:'53655D'},paragraph:{spacing:{after:160}}},{id:'Quote',name:'Quote',basedOn:'Normal',next:'Normal',quickFormat:true,run:{italics:true,color:'404040'},paragraph:{indent:{left:720,right:720},spacing:{before:160,after:160}}}]},
 sections:[{properties:{page:{size:{width:11906,height:16838},margin:{top:1417,bottom:1417,left:1701,right:1701,header:708,footer:708}}},children:[new X.Paragraph({})]}]})
fs.writeFileSync('assets/blank.docx',await X.Packer.toBuffer(d))
