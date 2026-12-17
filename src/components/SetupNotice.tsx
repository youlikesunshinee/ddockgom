// 배포(production)했는데 Supabase 연결 정보가 없을 때 보여 주는 안내
// (개발 중에는 임시 저장소를 쓰므로 이 화면이 나오지 않습니다)
export default function SetupNotice() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16">
      <h1 className="mb-4 text-2xl font-bold">설정이 아직 끝나지 않았어요</h1>
      <p className="mb-3">
        배포한 사이트의 환경변수에 <code>SUPABASE_URL</code>과 <code>SUPABASE_SECRET_KEY</code>를 넣어 주세요.
      </p>
      <p className="text-ink-soft">자세한 방법은 프로젝트 폴더의 SETUP.md 에 있습니다.</p>
    </main>
  );
}
