// Exact comparison of a returned raster and independent golden PNG.
// Intentionally not involved in processing the source image.
export function scoreControl(actual, expected) {
  const expectedCount=expected.data.reduce((count,value,index)=>index%4===3&&value>0?count+1:count,0);
  let retained=0,extra=0,altered=0;
  const dx=Math.floor((expected.width-actual.width)/2),dy=Math.floor((expected.height-actual.height)/2);
  for(let y=0;y<actual.height;y++)for(let x=0;x<actual.width;x++){
    const i=(y*actual.width+x)*4;if(!actual.data[i+3])continue;
    const ex=x+dx,ey=y+dy,inside=ex>=0&&ey>=0&&ex<expected.width&&ey<expected.height;
    const j=(ey*expected.width+ex)*4;
    if(!inside||!expected.data[j+3]){extra++;continue;}
    retained++;
    if([0,1,2,3].some(c=>actual.data[i+c]!==expected.data[j+c]))altered++;
  }
  const missing=expectedCount-retained,exactDimensions=actual.width===expected.width&&actual.height===expected.height;
  return {pass:missing===0&&extra===0&&altered===0&&exactDimensions,expectedCount,retained,missing,extra,altered,exactDimensions};
}
