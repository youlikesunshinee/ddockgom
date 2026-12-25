import Link from "next/link";
import { redirect } from "next/navigation";
import { requireStudent, type CurrentStudent } from "@/lib/auth";
import { storeReady, store } from "@/lib/store";
import SetupNotice from "@/components/SetupNotice";
import {
  buildCards,
  buildStage2,
  buildStage3,
  buildStage5,
  getToday,
  reviewNos,
  stage4Words,
  WEEKS_PER_GRADE,
  type Today,
} from "@/lib/learning";
import { isSituationTask } from "@/lib/feedback";
import { BEAR, cheer, formFor, SCENES, STAGE1_LINES, STAGE_NAMES, stageLines } from "@/lib/lines";
import { completeStage, continueNext, devJump, devNextDay, markScene } from "@/app/actions/learning";
import { logoutStudent } from "@/app/actions/student-auth";
import Stage1Cards from "./Stage1Cards";
import Quiz from "./Quiz";
import Stage4 from "./Stage4";
import SceneCard from "./SceneCard";
import Notebook from "./Notebook";
import { Bubble, SubmitButton } from "./parts";
import { Nick } from "@/components/Phrases";
import Fit from "@/components/Fit";
import Celebrate from "./Celebrate";
import Backdrop from "@/components/Backdrop";
import { placeFor } from "@/lib/places";
import PlaceIntro from "./PlaceIntro";
import { incidentFor } from "@/lib/incidents";
import Ico, { IcoTile } from "@/components/Ico";
import SoundToggle from "@/components/SoundToggle";

export const metadata = { title: "오늘의 수사 · 똑똑아침말" };

const isDev = process.env.NODE_ENV !== "production";

// 오늘의 활동: 내가 마친 단계 다음 단계를 하루 한 단계씩 (PRD 5.1)
export default async function TodayPage() {
  if (!(await storeReady())) return <SetupNotice />;
  const me = await requireStudent();
  if (!me.storySeen) redirect("/story"); // 처음 한 번: 시작 이야기부터 (PRD 5)
  if (!me.currentGrade || me.rediagnosisAllowed) redirect("/check"); // 그다음 탐정 실력 확인
  const today = await getToday(me);

  const weekLabel =
    today.kind === "stage" || today.kind === "doneToday"
      ? today.set.is_review_week
        ? `${today.set.grade}학년 단어 · 복습 주간`
        : `${today.set.grade}학년 단어 · ${today.set.week_no}/${WEEKS_PER_GRADE}주`
      : `${me.currentGrade}학년 단어`;

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-6 py-8 wide:max-w-6xl wide:py-4">
      {/* 배경: 오늘 수사하는 장소 (끝난 날은 마을 전체) */}
      <Backdrop img={today.kind === "stage" && !today.scene ? placeFor(today.stage, today.set.week_no).img : undefined} />
      <Fit>
      <header className="mb-6 wide:mb-4 flex items-center justify-between gap-3 rounded-2xl bg-card px-5 py-2">
        <span className="flex flex-col">
          <span className="font-bold">
            🔎 <Nick>{me.nickname}</Nick> 탐정
          </span>
          <span className="text-sm text-ink-soft">{weekLabel}</span>
        </span>
        <span className="flex items-center gap-1">
          <SoundToggle />
          <Link href="/notebook" className="text-coat">
            <IcoTile i="📒">수사 수첩</IcoTile>
          </Link>
          <form action={logoutStudent}>
            <button className="text-ink-soft">
              <IcoTile i="🚪">나가기</IcoTile>
            </button>
          </form>
        </span>
      </header>

      <Body me={me} today={today} />
      </Fit>

      {isDev && (
        <div className="mt-10 rounded-2xl border-2 border-dashed border-line px-4 py-3 text-sm text-ink-soft">
          <p className="mb-2">개발용 (배포하면 사라져요)</p>
          <div className="flex flex-wrap justify-center gap-3">
            {today.kind === "doneToday" && (
              <form action={devNextDay}>
                <SubmitButton className="btn btn-soft min-h-0 px-4 py-2 text-base">다음 날로 넘기기</SubmitButton>
              </form>
            )}
            <form action={devJump.bind(null, 13)}>
              <SubmitButton className="btn btn-soft min-h-0 px-4 py-2 text-base">13주차로</SubmitButton>
            </form>
            <form action={devJump.bind(null, 25)}>
              <SubmitButton className="btn btn-soft min-h-0 px-4 py-2 text-base">마지막 주로</SubmitButton>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}

async function Body({ me, today }: { me: CurrentStudent; today: Today }) {
  if (today.kind === "noGrade") {
    return (
      <Center>
        <Bubble img={BEAR.img} name={BEAR.name}>
          안녕, <Nick>{me.nickname}</Nick> 탐정! 먼저 탐정 실력을 확인해야 해.
        </Bubble>
      </Center>
    );
  }

  if (today.kind === "doneToday") {
    const { set, stage, completion: c, thanksGrade } = today;
    // 오늘 승급했으면 감사 장면부터 (PRD 6.8, 7.4)
    if (thanksGrade) {
      const s = SCENES.thanks;
      return (
        <SceneCard
          img={s.img}
          title={s.title}
          lines={s.lines}
          nick={me.nickname}
          button={s.button}
          action={markScene.bind(null, `thanks_g${thanksGrade}`)}
        />
      );
    }
    const weekDone = set.next_stage >= 6;
    const words = weekDone ? await weekWords(set.grade, set.word_nos) : [];
    return (
      <section className={`flex flex-col gap-6 ${weekDone ? "wide:grid wide:grid-cols-2 wide:items-center" : ""}`}>
        <Center>
          <Celebrate />
          <h1 className="mt-3 text-3xl font-bold">오늘 수사 완료!</h1>
          <p className="mt-2 text-lg text-ink-soft">
            {stage}단계 · {STAGE_NAMES[stage]}
          </p>
          {c?.total && stage !== 4 ? (
            <p className="mt-6 text-2xl">
              한 번에 맞힌 문제 <b className="text-coat">{c.correct}</b> / {c.total}
            </p>
          ) : null}
          <div className="mx-auto mt-6 max-w-xl text-left">
            <Bubble img={BEAR.img} name={BEAR.name} tone="good">
              {stage === 4 ? "문장을 끝까지 써 낸 탐정, 정말 멋져요!" : cheer(c?.correct ?? null, c?.total ?? null)}{" "}
              {weekDone
                ? me.graduated && set.grade === 6
                  ? "6학년 단어까지 모두 되찾았어요! 이제 헷갈린 단어를 다시 살펴보며 실력을 지켜요."
                  : me.currentGrade !== set.grade
                    ? `이제 ${me.currentGrade}학년 단어에 도전해요!`
                    : "이번 주 수사를 모두 마쳤어요! 되찾은 단어를 수사 수첩에 적었어요."
                : `다음은 ${stage + 1}단계! 지금 바로 이어서 해도 좋아요.`}
            </Bubble>
          </div>
          {/* 하루 한 단계로 끝나지 않게: 바로 다음 단계(주를 다 마쳤으면 다음 주)로 */}
          <form action={continueNext} className="mt-6">
            <SubmitButton className="btn btn-primary">
              <Ico i={weekDone ? "🗺️" : "🔍"} after>
                {weekDone ? "다음 주 수사 시작하기" : `${stage + 1}단계 수사 계속하기`}
              </Ico>
            </SubmitButton>
          </form>
        </Center>
        {weekDone && (
          <Notebook title={set.is_review_week ? `${set.grade}학년 복습 주간` : `${set.grade}학년 ${set.week_no}주차`} words={words} />
        )}
      </section>
    );
  }

  const { set, stage, scene } = today;
  const grade = set.grade;

  // 13주 변신 / 새 학년 다시 로봇 장면 (그날 활동 전에 한 번)
  if (scene) {
    const s = SCENES[scene];
    return (
      <SceneCard
        img={s.img}
        title={s.title}
        lines={s.lines}
        nick={me.nickname}
        button={s.button}
        action={markScene.bind(null, `${scene}_g${grade}`)}
      />
    );
  }

  const form = formFor(set.week_no, set.is_review_week, me.graduated);

  if (stage === 1) {
    const intro = set.is_review_week ? STAGE1_LINES.review(me.nickname) : STAGE1_LINES.enter(me.nickname);
    return <Stage1Cards setId={set.id} cards={await buildCards(set)} intro={intro} incident={incidentFor(1, form, set.week_no)} />;
  }

  const place = placeFor(stage, set.week_no);

  if (stage === 2 || stage === 3) {
    const [items, recs] = await Promise.all([
      stage === 2 ? buildStage2(set) : buildStage3(set),
      store().listLearningRecords(set.id, stage),
    ]);
    const lines = stageLines(stage, form);
    return (
      <PlaceIntro key={`${set.id}-${stage}-intro`} place={place} agent={lines} incident={incidentFor(stage, form, set.week_no)} show={recs.length === 0}>
        <Quiz
          key={`${set.id}-${stage}`}
          setId={set.id}
          stage={stage}
          items={items}
          answered={recs.map((r) => r.no)}
          lines={lines}
        />
      </PlaceIntro>
    );
  }

  if (stage === 4) {
    const [words, rec] = await Promise.all([stage4Words(set), store().getSentenceRecord(set.id)]);
    const lines = stageLines(4, form);
    return (
      <PlaceIntro key={`${set.id}-4-intro`} place={place} agent={lines} incident={incidentFor(stage, form, set.week_no)} show={!rec?.attempts?.length}>
        <Stage4
          key={set.id}
          setId={set.id}
          words={words.map((w) => ({ word: w.word, pos: w.pos, meaning: w.meaning, example: w.example }))}
          situation={isSituationTask(words)}
          initial={rec?.attempts ?? []}
          lines={lines}
        />
      </PlaceIntro>
    );
  }

  // 5단계: 틀린 단어 되찾기
  const nos = await reviewNos(set);
  const lines = stageLines(5, form);
  if (nos.length === 0) {
    return (
      <Center>
        <div className="mx-auto max-w-xl text-left">
          <Bubble img={lines.img} name={lines.name}>
            {lines.correct}
          </Bubble>
          <div className="mt-4">
            <Bubble img={BEAR.img} name={BEAR.name} tone="good">
              이번 주는 모두 한 번에 맞혔어요! 번짹이 물어 갈 단어가 하나도 없어요.
            </Bubble>
          </div>
        </div>
        <form action={completeStage.bind(null, set.id, 5)} className="mt-8">
          <SubmitButton>
            <Ico i="📒">수사 수첩에 적기</Ico>
          </SubmitButton>
        </form>
      </Center>
    );
  }
  const [items, recs] = await Promise.all([buildStage5(set, nos), store().listLearningRecords(set.id, 5)]);
  return (
    <PlaceIntro key={`${set.id}-5-intro`} place={place} agent={lines} incident={incidentFor(stage, form, set.week_no)} show={recs.length === 0}>
      <Quiz
        key={`${set.id}-5`}
        setId={set.id}
        stage={5}
        items={items}
        answered={recs.map((r) => r.no)}
        lines={lines}
      />
    </PlaceIntro>
  );
}

async function weekWords(grade: number, nos: number[]) {
  const vocab = await store().listVocab(grade);
  return nos.map((no) => vocab.find((v) => v.no === no)?.word ?? "");
}

function Center({ children }: { children: React.ReactNode }) {
  return <section className="mx-auto w-full max-w-3xl rounded-3xl bg-card px-6 py-10 text-center wide:py-6">{children}</section>;
}
