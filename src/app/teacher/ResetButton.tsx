"use client";

// 실수로 누르지 않도록 확인 창을 띄웁니다.
export default function ResetButton({ label }: { label: string }) {
  return (
    <button
      className="btn btn-soft min-h-0 px-3 py-1 text-sm"
      onClick={(e) => {
        if (!confirm(`${label} 학생의 비밀번호를 초기화할까요?\n그 탭에서는 다시 로그인해야 합니다.`)) {
          e.preventDefault();
        }
      }}
    >
      비밀번호 초기화
    </button>
  );
}
