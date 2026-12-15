// @vitest-environment jsdom
import {afterEach,beforeEach,describe,expect,it,vi} from 'vitest';
import {processImage} from './image';
describe('image processing fallback',()=>{
 const draw=vi.fn(),rotate=vi.fn(),translate=vi.fn();
 beforeEach(()=>{
  vi.stubGlobal('Image',class MockImage{naturalWidth=200;naturalHeight=100;onload:(()=>void)|null=null;onerror:(()=>void)|null=null;set src(_value:string){queueMicrotask(()=>this.onload?.())}});
  vi.spyOn(URL,'createObjectURL').mockReturnValue('blob:mock');vi.spyOn(URL,'revokeObjectURL').mockImplementation(()=>{});
  vi.stubGlobal('Worker',undefined);vi.stubGlobal('OffscreenCanvas',undefined);
  vi.stubGlobal('createImageBitmap',vi.fn(async()=>({width:100,height:50,close:vi.fn()})));
  vi.spyOn(HTMLCanvasElement.prototype,'getContext').mockReturnValue({fillStyle:'',fillRect:vi.fn(),translate,rotate,drawImage:draw} as unknown as CanvasRenderingContext2D);
  vi.spyOn(HTMLCanvasElement.prototype,'toBlob').mockImplementation(function(callback){callback(new Blob([new Uint8Array([82,73,70,70,4,0,0,0,87,69,66,80])],{type:'image/webp'}))});
 });
 afterEach(()=>vi.restoreAllMocks());
 it('creates a converted output and preserves aspect ratio for one dimension',async()=>{
  const progress:number[]=[];const blob=await processImage(new File(['source'],'source.jpg',{type:'image/jpeg'}),{format:'image/webp',quality:.8,width:100,rotation:0},p=>progress.push(p));
  expect(blob.type).toBe('image/webp');expect(draw).toHaveBeenCalledWith(expect.anything(),-50,-25,100,50);expect(progress).toEqual([5,10,70,100]);
 });
 it('rejects unsafe output dimensions',async()=>{
  await expect(processImage(new File(['source'],'source.jpg',{type:'image/jpeg'}),{format:'image/png',quality:1,width:12001,rotation:0})).rejects.toThrow(/Output dimensions/);
 });
 it('rejects encoded output whose MIME does not match the selected format',async()=>{
  await expect(processImage(new File(['source'],'source.jpg',{type:'image/jpeg'}),{format:'image/png',quality:1,rotation:0})).rejects.toThrow(/instead of PNG/);
 });
});
