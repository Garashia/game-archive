// Each row is a flight through three districts. A pair of nearby seals
// shares a single approach and has to be broken with one long throw.
export const routes=[
 {name:'夕映え埠頭',tag:'初級',length:1000,checks:[0,315,655],
  sectors:['夕映え埠頭','鉄塔回廊','雲上街'],intro:'巨大な鷹の一投で金の門を砕け。',
  gates:[[160],[528],[881]],walls:[[251,1],[397,-1],[611,1],[732,-1],[963,1]],
  posts:[32,72,109,191,231,274,303,348,388,430,471,556,596,635,689,730,772,810,910,952,991]},
 {name:'不夜城',tag:'中級',length:1100,checks:[0,366,737],
  sectors:['電飾市場','夜行線','不夜城'],intro:'動く赤い壁をかわせ。投球で粉砕も可能。',
  gates:[[195],[492],[705],[994]],walls:[[100,1],[262,-1],[338,1],[570,-1],[615,1],[814,-1],[900,1],[1068,-1]],
  posts:[33,70,111,149,223,258,299,343,400,440,519,558,596,637,672,770,806,846,886,922,961,1022,1061,1096]},
 {name:'雲海列島',tag:'上級',length:1200,checks:[0,401,795],
  sectors:['雲海列島','天風大橋','朝日楼'],intro:'金の目盛りで離し、一投で二枚抜き。',
  gates:[[152,188],[340,376],[557,593],[736,772],[941,977],[1118,1154]],
  walls:[[244,-1],[470,1],[644,-1],[853,1],[1026,-1],[1190,1]],
  posts:[34,73,112,212,254,292,433,475,508,614,652,687,828,871,908,998,1040,1077,1170]}
];
export function layout(index){
 const row=routes[index];
 const anchors=row.posts.map((s,i)=>({s,x:(i%2?1:-1)*[6,8,10,7,9][(index*2+i)%5],
  y:[71,74,73,76,72,75][(index+i)%6],i,kind:'roof'}));
 const walls=row.walls.map(([s,safe],i)=>({s,safe,i}));
 const seals=row.gates.flat();
 const feathers=Array.from({length:Math.floor(row.length/40)},(_,i)=>{
  const s=51+i*39;
  const wall=walls.find(b=>b.s>s-14&&b.s<s+41);
  return {s,x:(wall?.safe||(Math.sin(s*.05)>0?1:-1))*7,y:56+Math.cos(s*.087)*3};
 });
 return {anchors,walls,seals,feathers};
}
