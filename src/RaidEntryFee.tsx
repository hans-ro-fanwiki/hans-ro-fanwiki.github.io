interface Fee {announced:number;client:number;verified:boolean}
export const money=(value:number)=>value>=10000?(value/10000).toLocaleString('zh-TW')+' 萬':value.toLocaleString('zh-TW');

export function RaidEntryFee({fee}:{fee:Fee}) {
 return <p className="raid-entry-fee">
  <strong>入場費</strong>　{money(fee.announced)} Zeny · 首次通關前免費，進場才扣（V0.18.0 公告原價；V0.27.0 公告入場費減半，實際金額待驗證）
  {!fee.verified&&<>
   {' '}<span className="pending-badge">待驗證</span>
   <small>遊戲內實際扣款金額可能依設定調整（原參考值 {money(fee.client)} Zeny），請以進場提示為準。</small>
  </>}
 </p>;
}
