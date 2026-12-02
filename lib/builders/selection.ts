// Chipotle's established full/split/double policy, independent of restaurant ids.
export function getSplitSelectionMultiplier(mode:"normal"|"double",count:number){
  if(count<=0)return 0;
  if(mode==="double")return count===1?2:1;
  return count===1?1:0.5;
}
export function toggleBuilderSelection(ids:string[],id:string,selected:boolean,max:number){
  if(!selected)return ids.filter(value=>value!==id);
  return ids.includes(id)||ids.length>=max?ids:[...ids,id];
}
