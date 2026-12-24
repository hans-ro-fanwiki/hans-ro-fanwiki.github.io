/** 公告原文的 [新增]／[調整] 標記；沒標記的不替官方猜分類。 */
export const NOTE_KINDS=['新增','調整','改善','修正','說明'] as const;
export type NoteKind=typeof NOTE_KINDS[number];
export interface ReleaseNote {kind?:NoteKind;title?:string;text:string;/** 原文自己的段落標題，例如「智能傭兵」 */heading?:boolean}

/** 冒號前若只是「公告」「修正」這類開頭語，不能當小標。 */
const LEAD_WORDS=new Set(['公告','注意','改善','修正','調整','新增','說明']);

const isKind=(value:string):value is NoteKind=>(NOTE_KINDS as readonly string[]).includes(value);

/** 「[新增] 聖誕主城：主城換上…」→ 分類、小標、內文。冒號前太長或含標點就不是小標，整句保留。 */
export function parseNote(note:string):ReleaseNote {
 const tag=note.match(/^\[([^\]]+)\]\s*/);
 const kind=tag&&isKind(tag[1])?tag[1]:undefined;
 const body=kind?note.slice(tag![0].length):note;
 const head=body.match(/^([^：，。；！？]{2,26})：(?=[^）])/);
 if(head&&!LEAD_WORDS.has(head[1]))return {kind,title:head[1],text:body.slice(head[0].length)};
 return !kind&&/^(【.+】|[\p{Script=Han}]{2,10})$/u.test(body)?{text:body,heading:true}:{kind,text:body};
}

export interface NoteGroup {kind?:NoteKind;notes:ReleaseNote[]}
/** 有標記的公告依分類收在一起；沒標記的可能是上下文（段落標題），夾在中間時維持原順序不分組。 */
export function groupNotes(notes:readonly string[]):NoteGroup[] {
 const parsed=notes.map(parseNote);
 const firstPlain=parsed.findIndex(note=>!note.kind);
 const plainAtEnd=firstPlain<0||parsed.slice(firstPlain).every(note=>!note.kind);
 if(firstPlain===0||!plainAtEnd)return [{notes:parsed}];
 const groups:NoteGroup[]=NOTE_KINDS.map(kind=>({kind,notes:parsed.filter(note=>note.kind===kind)}));
 if(firstPlain>0)groups.push({notes:parsed.slice(firstPlain)});
 return groups.filter(group=>group.notes.length>0);
}

export function countKinds(notes:readonly string[]):[NoteKind,number][] {
 const parsed=notes.map(parseNote);
 return NOTE_KINDS.map(kind=>[kind,parsed.filter(note=>note.kind===kind).length] as [NoteKind,number]).filter(([,count])=>count>0);
}

/** 空白分隔的每個詞都要出現在版本、標題、日期或內文。 */
export function matchesRelease(release:{version:string;title:string;date:string;notes:readonly string[];pending?:readonly string[]},query:string):boolean {
 const words=query.toLowerCase().split(/\s+/).filter(Boolean);
 const text=['v'+release.version,release.title,release.date,release.date.slice(5).replace('-','/'),...release.notes,...release.pending??[]].join('\n').toLowerCase();
 return words.every(word=>text.includes(word));
}
export function noteHit(note:ReleaseNote,query:string):boolean {
 const words=query.toLowerCase().split(/\s+/).filter(Boolean);
 const text=((note.title??'')+'\n'+note.text).toLowerCase();
 return words.length>0&&words.some(word=>text.includes(word));
}
