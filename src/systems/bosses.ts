import { tr } from '../i18n';
import type { EnemyId, Intent, SkillId } from './battle';

/** 陣法：首領的最後階段，官將依這個順序自動到場結陣 */
export const FORMATIONS = {
  seal: { name: tr('引・困・封'), seq: ['lantern_child', 'general_blue', 'judge'] },
  chase: { name: tr('引・破・追'), seq: ['lantern_child', 'general_red', 'tiger'] },
  grand: { name: tr('六將總封陣'), seq: ['lantern_child', 'general_red', 'general_blue', 'tiger', 'general_green', 'judge'] },
} satisfies Record<string, { name: string; seq: SkillId[] }>;
export type FormationId = keyof typeof FORMATIONS;

/** 二階段的一道題：玩家選對，幻象才會散去 */
interface Round { ask?: string; hint: string; options: { label: string; desc: string; wrong: string[] }[]; answer: number; right: string[] }
export interface Boss {
  /** 煞氣降到這個比例就進入下一階段 */
  floors: [number, number];
  scripts: [Intent[], Intent[]];
  /** 擋在前面、讓傷害減半的東西，要由特定官將排除 */
  cover: { by: SkillId; mark: string; intent: string; on: string; block: string; off: string };
  idle: { intent: string; say: string };
  calm: { intent: string; say: string };
  wail: string;
  miss: string;
  illusionMark: string;
  /** 答錯時暴怒的樣子 */
  rage: string;
  phase2: string[];
  phase3: string[];
  /** 官將到場結陣前的一句旁白 */
  gather: string;
  respond: { label: string; desc: string };
  rounds: Round[];
  accompany: Partial<Record<SkillId, string>>;
  formation: FormationId;
  /** 分身頭上的文字；沒有就不分身 */
  clones?: string[];
}

/** 四張椅子對應的童謠：一道刻痕代表一個字，beats 是實際唱出來的字數 */
export const CHAIR_SONG = [
  { notches: 3, lyric: tr('月光光'), beats: 3 },
  { notches: 4, lyric: tr('竹椅排排'), beats: 4 },
  { notches: 5, lyric: tr('你坐我也坐'), beats: 5 },
  { notches: 6, lyric: tr('還有一個'), beats: 4 },
];
const written = (c: (typeof CHAIR_SONG)[number]) => c.lyric + '□'.repeat(c.notches - c.beats);

export const BOSSES: Partial<Record<EnemyId, Boss>> = {
  boss_chair: {
    floors: [0.6, 0.25],
    scripts: [['idle', 'strike', 'wail', 'strike'], ['calm']],
    cover: { by: 'general_blue', mark: tr('座椅'), intent: tr('想挪動座椅'), on: tr('竹椅喀喀作響，全都圍到她身邊。'), block: tr('座椅擋在前面，力道使不上來。也許藍臉將軍定得住。'), off: tr('寒氣一凝，亂跑的座椅全都停住了。') },
    idle: { intent: tr('躲起來偷笑'), say: tr('「嘻嘻，找不到、找不到。」竹椅喀喀敲個不停。') },
    calm: { intent: tr('輕輕唱著童謠'), say: tr('「還有一個……」她停在那裡，等了兩拍。') },
    wail: tr('哭聲震得窗子嗡嗡響，'),
    miss: tr('撲了個空。那張椅子上沒有人。'),
    illusionMark: tr('分身'),
    rage: tr('「你根本沒有在聽！」四張竹椅一起砸了過來！'),
    phase2: [tr('「每次都是你們問我。這次，換我問你：哪一個是我？」'), tr('四張竹椅上，都坐著同一個小女孩。'), tr('每張椅子，是請她的歌裡的一句。她就坐在少了字的那一句。'), tr('想清楚再選。猜錯了，她會暴怒！')],
    phase3: [tr('她不笑了，也不躲了，只是抱著膝蓋，小聲唱歌。'), tr('月光光，竹椅排排，你坐我也坐，還有一個……喀、喀。')],
    gather: tr('紅線亮了起來。官將們要上場了！'),
    respond: { label: tr('辨認'), desc: tr('一張椅子是一句歌詞。\n找出少了字的那一句，她就在那裡。') },
    rounds: [{
      hint: tr('燈光停在第四張椅子上：那一句，少了兩個字。'),
      options: CHAIR_SONG.map((c, i) => ({
        label: tr('第{0}句', tr('一二三四')[i]),
        desc: tr('「{0}」\n這句該有 {1} 個字，歌裡唱了 {2} 個字。\n她坐在這張椅子上嗎？', written(c), c.notches, c.beats),
        wrong: [tr('「{0}」{1} 個字，刻 {2} 道，一個字都沒少。', c.lyric, c.beats, c.notches), tr('她不在這裡。找找看，哪一句少了字？')],
      })),
      answer: 3,
      right: [tr('刻了六道，歌詞卻只有四個字。少掉的兩個字，就是她的名字！'), tr('「……你記得那首歌？」幻影一個一個消失了。')],
    }],
    accompany: { lantern_child: tr('引路童子高舉蓮花燈，照亮了整間教室！'), general_blue: tr('藍臉將軍大喝一聲，寒氣定住了亂飛的竹椅！'), judge: tr('判官大筆一揮，封住了纏著她的煞氣！') },
    formation: 'seal',
    clones: CHAIR_SONG.map(written),
  },
  boss_lintou: {
    floors: [0.6, 0.25],
    scripts: [['idle', 'strike', 'wail', 'strike'], ['calm']],
    cover: { by: 'tiger', mark: tr('藤蔓'), intent: tr('想讓藤蔓圍住自己'), on: tr('林投的藤蔓竄出地面，圍成一道牆。'), block: tr('藤蔓擋在前面，力道使不上來。也許虎爺咬得斷。'), off: tr('虎爺一口咬斷了藤蔓！') },
    idle: { intent: tr('在霧裡徘徊'), say: tr('霧裡傳來傘骨輕輕碰撞的聲音。') },
    calm: { intent: tr('望著海的方向'), say: tr('「回來……」她輕輕說，不知道是對誰。') },
    wail: tr('海風呼嘯而過，'),
    miss: tr('霧太濃了，打不到。她在等你回答。'),
    illusionMark: tr('海霧'),
    rage: tr('「連你也騙我！」海風捲起藤蔓，狠狠抽了過來！'),
    phase2: [tr('海霧湧了上來。她停下動作，在霧裡問你話。'), tr('選一句話回答她。左邊會寫出這句話的依據。'), tr('想清楚再回答。說錯了，她會暴怒！')],
    phase3: [tr('海風捲起滿地的沙，把你們隔在兩邊。'), tr('她沒有再動手，只是望著海。')],
    gather: tr('紅線亮了起來。官將們要上場了！'),
    respond: { label: tr('回應'), desc: tr('她在問你問題，\n選一句話回答她。') },
    rounds: [
      {
        ask: tr('「他沒有回來，是因為船也沉了吧？」'),
        hint: tr('燈光照亮了船簿：他的船，「平安靠岸，全船無事」。'),
        options: [
          { label: tr('對，大家都說船沉了'), desc: tr('依據：海邊的傳言。\n可是，沒有人親眼看過。'), wrong: [tr('「大家都說……可是，誰看見了？」'), tr('聽來的話，沒辦法回答她。船簿上是怎麼寫的？')] },
          { label: tr('不，他的船平安到了'), desc: tr('依據：舊船簿。\n「平安靠岸，全船無事。」'), wrong: [] },
          { label: tr('我不知道'), desc: tr('船夫當年，也是這樣回答她的。'), wrong: [tr('「你也不肯告訴我……」'), tr('她聽過太多次「不知道」了。船簿上，明明有寫。')] },
        ],
        answer: 1,
        right: [tr('「平安……靠岸？」她手上的傘，慢慢垂了下來。')],
      },
      {
        ask: tr('「他說端午前會加倍還我。是生意不好，才沒有還嗎？」'),
        hint: tr('燈光照亮了四封信。他拿走全部的錢，卻沒說自己住哪裡。'),
        options: [
          { label: tr('對，他也很辛苦'), desc: tr('依據：沒有。這是你猜的。'), wrong: [tr('「他辛苦……那我的孩子呢？」'), tr('這只是猜的。看看信封，少了什麼？')] },
          { label: tr('他只是忘記了'), desc: tr('依據：沒有。\n那是她全部的家產。'), wrong: [tr('「我全部的家產……他會忘記？」'), tr('這麼多錢，不可能忘記。信封上，為什麼沒有地址？')] },
          { label: tr('不，他從一開始就在騙你'), desc: tr('依據：四封沒寄出的信。\n拿光她的錢，卻不說住哪裡。'), wrong: [] },
        ],
        answer: 2,
        right: [tr('「……對。他從來不肯說，他住在哪裡。」')],
      },
      {
        ask: tr('「是我太笨，才會被騙光一切嗎？」'),
        hint: tr('燈光映出船夫的話：他拿她的錢，在對岸過好日子。'),
        options: [
          { label: tr('你沒有錯，是他騙了你'), desc: tr('依據：船夫親眼看見。\n他拿她的錢，在對岸開了店。'), wrong: [] },
          { label: tr('你不該相信他'), desc: tr('她相信的，是丈夫最好的朋友。'), wrong: [tr('「……果然，都是我的錯。」'), tr('不對。錯的是騙人的人，不是相信別人的人。')] },
          { label: tr('再等等，他會回來的'), desc: tr('她已經等了很久很久。'), wrong: [tr('「你也要騙我嗎？」'), tr('船夫說過，他在對岸過得很好。別再讓她等了。')] },
        ],
        answer: 0,
        right: [tr('「不是……我的錯？」'), tr('從來沒有人，這樣對她說過。'), tr('霧散了。她就站在那裡。')],
      },
    ],
    accompany: { lantern_child: tr('引路童子提燈一照，海霧裡出現了一條路！'), general_red: tr('紅臉將軍全力一劈，火光破開了風沙！'), tiger: tr('虎爺縱身一躍，撲散了她身上的怨氣！') },
    formation: 'chase',
  },
  boss_chen: {
    floors: [0.6, 0.25],
    scripts: [['idle', 'strike', 'wail', 'strike'], ['calm']],
    cover: { by: 'general_red', mark: tr('護煞'), intent: tr('想張開護煞'), on: tr('舊宅的燈一閃，她張開了護煞！這層保護罩，會擋掉一半傷害。'), block: tr('護煞擋掉了一半傷害。召請紅臉將軍，可以打碎它。'), off: tr('烈焰一閃，護煞應聲碎裂！') },
    idle: { intent: tr('聽著四周的閒話'), say: tr('四面八方，都是壓低聲音的閒話。') },
    calm: { intent: tr('別過頭，不說話'), say: tr('她站在空白的牌位前面，沒有回頭。') },
    wail: tr('怨風捲過整條巷子，'),
    miss: tr('閒話圍成了一道牆，打不到她。她在等你回答。'),
    illusionMark: tr('閒話'),
    rage: tr('「你跟他們一樣！」怨風呼嘯，整條巷子的門窗都炸開了！'),
    phase2: [tr('四周響起了閒話，一句比一句大聲。'), tr('她停下動作，看著你。她想知道，你信不信。'), tr('選一句話回答她。左邊會寫出這句話的依據。'), tr('想清楚再回答。說錯了，她會暴怒！')],
    phase3: [tr('閒話全都停了。她別過頭，不再動手。'), tr('「……就算你信我，那塊牌子，也還是空的。」')],
    gather: tr('紅線亮了起來。六位將軍，要上場了！'),
    respond: { label: tr('回應'), desc: tr('她在問你問題，\n選一句話回答她。') },
    rounds: [
      {
        ask: tr('「他們說我收了錢。你也這樣想嗎？」'),
        hint: tr('燈光照亮了那包銀子：「請收回，莫再來。」'),
        options: [
          { label: tr('話本上是這樣寫的'), desc: tr('依據：說書人的話本。\n可是，他自己也只是聽來的。'), wrong: [tr('「連你也信話本……」'), tr('話本是編出來賣錢的。銀子後來，去了哪裡？')] },
          { label: tr('你婆婆收了，你沒辦法'), desc: tr('婆婆的確收了錢。\n可是，守娘後來做了什麼？'), wrong: [tr('「我不是沒辦法。我有說『不要』。」'), tr('她做了一件很勇敢的事。想想那包銀子。')] },
          { label: tr('你把銀子退回去了'), desc: tr('依據：退回的銀子。\n「請收回，莫再來。陳守娘。」'), wrong: [] },
        ],
        answer: 2,
        right: [tr('「……對。我一毛錢，都沒有拿。」'), tr('一句閒話，消失了。')],
      },
      {
        ask: tr('「知縣說，我是生病死的。」'),
        hint: tr('燈光照亮了狀紙：「家姐滿身是傷，並非病故。」'),
        options: [
          { label: tr('不是。你弟弟都寫下來了'), desc: tr('依據：弟弟的狀紙。\n「滿身是傷，並非病故。」'), wrong: [] },
          { label: tr('知縣說的，應該沒錯'), desc: tr('依據：公堂的案卷。\n可是，知縣和師爺有交情。'), wrong: [tr('「是啊，大家都聽他的。」'), tr('案卷上的假話，剛才已經劃掉了。是誰親眼看過她的傷？')] },
          { label: tr('都過去了，別再想了'), desc: tr('她被關在裡面的時候，\n大概也有人這樣說過。'), wrong: [tr('「過去了？那為什麼，這盞燈還亮著？」'), tr('她要的是一句真話。看看弟弟寫了什麼。')] },
        ],
        answer: 0,
        right: [tr('「弟弟……他一直都沒有放棄我。」'), tr('又一句閒話，消失了。')],
      },
      {
        ask: tr('「反正，從來沒有人在乎過我。」'),
        hint: tr('燈光照亮了那堆石頭，和寫滿名字的紙。'),
        options: [
          { label: tr('你現在很有名啊'), desc: tr('依據：說書人的話本。\n大家記得的，是那個女鬼。'), wrong: [tr('「他們怕的是女鬼。不是在乎我。」'), tr('有名，和有人在乎，不一樣。公堂裡，還有一樣東西。')] },
          { label: tr('有。整條街都為你丟了石頭'), desc: tr('依據：街坊的石頭。\n底下的紙，寫滿了他們的名字。'), wrong: [] },
          { label: tr('對不起，沒有人幫你'), desc: tr('那天晚上，確實沒有人開門。\n可是，後來呢？'), wrong: [tr('「……我就知道。」'), tr('後來，有很多人站了出來。打更的說過，他們做了什麼？')] },
        ],
        answer: 1,
        right: [tr('「整條街……都是為了我？」'), tr('她伸手摸了摸那些名字，很久很久，沒有說話。'), tr('最後一句閒話，也消失了。')],
      },
    ],
    accompany: {
      lantern_child: tr('引路童子提起燈：「別怕，路在這邊。」'), general_green: tr('損將軍重重頓下三叉：「害你的人，由我來罰。」'), general_blue: tr('藍臉將軍定住了怨風：「那些閒話，到此為止。」'),
      tiger: tr('虎爺一聲低吼：「欺負你的人，虎爺替你記著。」'), general_red: tr('紅臉將軍一刀劈開門閂：「這扇門，再也不會鎖上。」'), judge: tr('判官提起了筆：「陳守娘。此案，今日重審。」'),
    },
    formation: 'grand',
  },
};
