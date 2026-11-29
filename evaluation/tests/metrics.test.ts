import { describe,expect,it } from 'vitest';
import { normalize,wer,cer,editCounts } from '../../scripts/benchmark/metrics';
describe('speech benchmark metrics',()=>{
it('normalizes native digits before scoring',()=>{expect(normalize('१२३ ಕನ್ನಡ')).toBe('123 ಕನ್ನಡ');expect(normalize('೧೨೩')).toBe('123');});
it('scores exact and substituted transcripts',()=>{expect(wer('BP 120/80','BP 120/80')).toBe(0);expect(cer('ಕನ್ನಡ','ಕನ್ನಡ')).toBe(0);expect(editCounts(['a','b'],['a','c'])).toBe(1);});
});
