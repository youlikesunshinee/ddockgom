// 배포(production)에 저장소가 아직 없을 때 보여 주는 안내
// (개발 중에는 내 PC 파일에 저장하므로 이 화면이 나오지 않습니다)
export default function SetupNotice() {
  return (
    <main className="mx-auto w-full max-w-xl flex-1 px-6 py-16">
      <h1 className="mb-4 text-2xl font-bold">설정이 아직 끝나지 않았어요</h1>
      <p className="mb-3">
        버셀 프로젝트의 <b>Storage</b> 탭에서 <b>Upstash for Redis</b> 저장소를 만들어 이 프로젝트에 연결한 뒤 다시
        배포해 주세요.
      </p>
      <p className="text-ink-soft">자세한 방법은 프로젝트 폴더의 SETUP.md 에 있습니다.</p>
    </main>
  );
}
