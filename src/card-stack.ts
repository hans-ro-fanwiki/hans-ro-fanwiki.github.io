import data from './data/hans-v0380.json' with {type:'json'};

export const stack=data.stack;
export const stackCards:Record<number,string>={
 4694:'瘋兔',4700:'幽靈劍士',4705:'卡浩',4706:'惡魔女僕',4708:'狂暴小惡魔',4699:'裘卡（鬼牌）'
};
export const stackPartners:Record<number,string>={
 4392:'監視者',4462:'硬石猛瑪',4352:'變異的闇●劍士',4679:'泥人巨像',4682:'巨卵巢',
 4675:'變異的闇●弓箭手',4677:'沙漠之狼首領',4640:'英雄・監視者',4651:'英雄・變異的闇●劍士'
};
export function stackExtra(id:number,count:number,critPercent:number,partner=false):number{
 const n=Math.min(Math.floor(count),stack.max[String(id) as keyof typeof stack.max]);
 if(!(n>=2)||(id===4708&&!partner))return 0;
 if(id!==4699)return stack.tbl[String(id) as keyof typeof stack.tbl][n];
 const {p,s,cd,w,g1}=stack.jk;
 const crit=Math.min(1,critPercent/100);
 if(!(crit>0))return 0;
 const factor=(copies:number)=>1-s+s*Math.min(60*cd,1/(1-crit*Math.min(1,p*copies)));
 return Math.max(0,Math.round(w*Math.log(factor(n)/factor(1))-(n-1)*g1));
}
