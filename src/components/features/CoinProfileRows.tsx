interface CoinProfileRowsProps {rows:string[][]}
export default function CoinProfileRows({rows}:CoinProfileRowsProps){
 return <dl className="np-profile-rows">{rows.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}
