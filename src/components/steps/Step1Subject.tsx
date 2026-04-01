import React, { useState } from "react";
import { Button } from "../ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "../ui/card";
import { Plus, X } from "lucide-react";

interface Props {
  subjects: string[];
  onUpdate: (subjects: string[]) => void;
  onNext: () => void;
}

export default function Step1Subject({ subjects, onUpdate, onNext }: Props) {
  const [custom, setCustom] = useState("");

  const addCustom = () => {
    const trimmed = custom.trim();
    if (trimmed && !subjects.includes(trimmed)) {
      onUpdate([...subjects, trimmed]);
      setCustom("");
    }
  };

  const remove = (name: string) => {
    onUpdate(subjects.filter((s) => s !== name));
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>📚 Step 1: 교과목 입력</CardTitle>
        <p className="text-sm text-gray-500">분석할 교과목명을 입력하세요 (복수 입력 가능)</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* 교과목 직접 입력 */}
        <div>
          <p className="text-sm text-gray-600 mb-2">교과목명을 입력하고 추가 버튼을 눌러주세요.</p>
          <div className="flex gap-2">
            <input
              type="text"
              value={custom}
              onChange={(e) => setCustom(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addCustom()}
              placeholder="예: 아동간호학실습, 아동간호학Ⅰ, 성인간호학Ⅱ..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-blue-400"
            />
            <Button variant="outline" onClick={addCustom} disabled={!custom.trim()}>
              <Plus className="w-4 h-4 mr-1" /> 추가
            </Button>
          </div>
        </div>

        {/* 입력된 과목 목록 */}
        {subjects.length > 0 && (
          <div className="pt-2">
            <p className="text-sm text-gray-500 mb-2">입력된 교과목 ({subjects.length}개)</p>
            <div className="flex flex-wrap gap-2">
              {subjects.map((name) => (
                <span
                  key={name}
                  className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 text-blue-700 rounded-full text-sm"
                >
                  {name}
                  <button onClick={() => remove(name)} className="hover:text-red-500 cursor-pointer">
                    <X className="w-3 h-3" />
                  </button>
                </span>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end pt-4">
          <Button onClick={onNext} disabled={subjects.length === 0}>
            다음 단계 →
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
