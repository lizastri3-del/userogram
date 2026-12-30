// Запоминаем только публичный код приглашения. Данные аккаунта Telegram
// остаются на транспортном уровне и никогда не попадают в ссылку.
const plain = /^[a-f0-9]{20}$/;

export function inviteCode(p) {
  return plain.test(p.inviteCode) ? p.inviteCode : '';
}

// Выпуски из сохранений до 2.0 не содержат source и считаются крутками.
export const isSpin = source => source!=='builder' && source!=='reroll' && source!=='device';

export function spinTotal(state,p,limit=Infinity) {
  let rolls=0;
  for(const {name,edition} of p.history){
    const source=state.names[name]?.issues[edition-1]?.source;
    if(isSpin(source) && ++rolls===limit)break;
  }
  return rolls;
}

export function networkView(state,id) {
  const p=state.players[id];
  const people=(p.friends??[]).map(friend=>{
    const other=state.players[friend];
    if (!other)return null;
    const rolls=spinTotal(state,other,10);
    return {label:other.hidden?'Скрыто':other.label,rolls,ready:rolls===10};
  }).filter(Boolean);
  const active=people.filter(f=>f.ready).length;
  return {code:inviteCode(p),people,active,claimed:p.inviteClaims??0,
    ready:Math.max(0,active-(p.inviteClaims??0)),invited:!!p.invitedBy};
}

export function acceptInvite(state,id,code) {
  const p=state.players[id];
  if (!plain.test(code)||p.history.length||p.invitedBy)return null;
  const entry=Object.entries(state.players).find(([,other])=>inviteCode(other)===code);
  if(!entry || entry[0]===id || entry[1].invitedBy===id || (entry[1].friends?.length??0)>=100)return null;
  const [friend,host]=entry;
  p.invitedBy=friend;
  host.friends=[...(host.friends??[]),id];
  return friend;
}

export function claimFriends(state,id,addEnergy,now,events) {
  const p=state.players[id];
  const {ready,active}=networkView(state,id);
  if(!ready)throw Error('Приглашённому игроку нужно сделать 10 круток.');
  addEnergy(p,ready*5,now,events);
  p.inviteClaims=active;
  return {message:`За друзей · +${ready*5} зарядов`};
}
