import {describe,it,expect} from 'vitest';
import {validateImage,formatBytes,outputName} from './image';
describe('image utilities',()=>{
 it('rejects unsupported, empty and oversized inputs',()=>{expect(()=>validateImage(new File(['x'],'a.pdf',{type:'application/pdf'}))).toThrow(/Choose/);expect(()=>validateImage(new File([],'empty.png',{type:'image/png'}))).toThrow(/empty/);expect(()=>validateImage(new File(['12345'],'large.png',{type:'image/png'}),4)).toThrow(/50 MB/)});
 it('accepts a supported non-empty image',()=>{expect(()=>validateImage(new File(['pixels'],'picture.webp',{type:'image/webp'}))).not.toThrow()});
 it('formats output names safely with correct extensions',()=>{expect(outputName('../my:pic.png','image/jpeg')).toBe('_my_pic.jpg');expect(outputName('sample','image/webp')).toBe('sample.webp')});
 it('formats sizes for humans',()=>{expect(formatBytes(900)).toBe('900 B');expect(formatBytes(2048)).toBe('2 KB')});
});
