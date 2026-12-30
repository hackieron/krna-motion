// Look up each uniform location once.
export function uniforms(gl,program){
 const known=new Map()
 return name=>{
  if(!known.has(name))known.set(name,gl.getUniformLocation(program,name))
  return known.get(name)
 }
}
