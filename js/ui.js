// 저장하지 않는 화면 상태
import { today } from './util.js';

const T = today();
export const ui = { date: T, cal: T.slice(0, 7), money: T.slice(0, 7), upFilter: 'all', pageId: null, listId: null, vocabFilter: 'all', vocabRound: 0, vocabSet: null, vocabKey: '' };
