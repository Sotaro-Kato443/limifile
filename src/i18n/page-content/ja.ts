import type { JapanesePageContent } from "../page-content-types";

const FEATURES_HEADING = "このツールでできること";
const HOW_TO_HEADING = "使い方";
const LIMITATIONS_HEADING = "重要な制約";
const PRIVACY_HEADING = "プライバシー";
const SPECS_HEADING = "仕様";
const FAQ_HEADING = "よくある質問";
const RELATED_HEADING = "関連ツール";
const POPULAR_SIZES_HEADING = "人気の容量";

/**
 * 日本語のページ固有コンテンツ。src/i18n/page-content/en.tsと同じ事実・制約・注意書きを、
 * 弱めたり強めたりせずに自然な日本語で表現する(PR A3: search-readiness content)。
 * 各段落・箇条書きはsrc/components/**・test/**から確認した実装事実のみを根拠にしている。
 *
 * 日本語で公開するルートだけを実装する。20/50/100/200KBなどの英語専用ページは含めない。
 * 日本語の一般圧縮・500KBページからは、日本語専用1MBページに案内する。
 */
export const ja: JapanesePageContent = {
  home: {
    cardsAriaLabel: "利用できるツール",
    intro: [
      {
        type: "text",
        text: "無料で使える、画像の変換・圧縮・リサイズなどのWebツールです。選んだ画像は端末内で処理され、LimiFileのサーバーにはアップロードされません。",
      },
    ],
    popularSizesHeading: POPULAR_SIZES_HEADING,
    popularSizesLinks: [],
    purposeHeading: "目的から選ぶ",
    purposeGroups: [
      {
        title: "形式を変えたい",
        links: [
          { page: "heic-to-jpg", label: "HEIC→JPG" },
          { page: "png-to-webp", label: "PNG→WebP" },
          { page: "png-to-jpg", label: "PNG→JPG" },
          { page: "webp-to-jpg", label: "WebP→JPG" },
        ],
      },
      {
        title: "容量を小さくしたい",
        links: [
          { page: "compress-image", label: "容量指定圧縮" },
          { page: "compress-image-to-500kb", label: "500KB圧縮" },
          { page: "compress-png", label: "PNG容量圧縮" },
        ],
      },
      {
        title: "情報を削除したい",
        links: [{ page: "remove-exif", label: "メタデータ削除" }],
      },
    ],
    analyzePrompt: "形式・容量を確認する",
    analyzeLinkLabel: "画像を解析",
    limitationsHeading: "知っておきたい制約",
    limitations: [
      "容量指定圧縮・500KB圧縮のページでは、指定容量への到達を保証していません。",
      "圧縮・変換によって画質・寸法・透明度が変化する場合があります。",
      "メタデータ削除は、必要な場合に限り向き情報と色プロファイルを残すため、あらゆる識別情報の削除を保証するものではありません。",
      "元の画像は別途保存しておき、処理結果を必ず確認してください。",
    ],
    analyzeHeading: "画像を選んで解析する",
    analyzeParagraph:
      "上のツールを使う前に、画像を選択して形式・容量・寸法だけを確認することもできます。解析だけであれば変換・圧縮・削除は行われません。",
    faqHeading: FAQ_HEADING,
    faq: [
      {
        question: "アカウント登録やインストールは必要ですか?",
        answer:
          "不要です。すべてのツールはブラウザ内で直接動作し、インストールやアカウント登録は必要ありません。",
      },
      {
        question: "画像はどこかにアップロードされますか?",
        answer:
          "されません。LimiFileのツールはバックグラウンドのWorkerを使って端末内で画像を処理し、画像データをサーバーへ送信することはありません。",
      },
      {
        question: "メールやメッセージ用に写真を小さくしたい場合、どのツールを使えばよいですか?",
        answer:
          "上限が決まっている場合は容量指定圧縮を、手早く済ませたい場合は500KB圧縮を使ってください。",
      },
      {
        question: "スマートフォンのブラウザでも使えますか?",
        answer:
          "モダンなデスクトップ・モバイルブラウザで動作するよう作られていますが、一部のツールはWorker・WebAssembly・OffscreenCanvasへの対応が必要で、対応していない場合はその旨が表示されます。",
      },
      {
        question: "複数の画像をまとめて処理できますか?",
        answer:
          "複数ファイルを選択できますが、各ツールは同時にではなく、開始した順に1件ずつ処理します。",
      },
    ],
  },
  tools: {
    "heic-to-jpg": {
      intro: [
        {
          type: "text",
          text: "iPhoneで撮影したHEIC/HEIF写真を、ブラウザから出ることなくJPGに変換します。変換はバックグラウンドのWorker内で行われるため、処理中も画面が固まりません。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "拡張子ではなく実際のファイル構造からHEIC/HEIFを判定します。",
        "共有や互換性に適した固定の品質でJPGへ変換します。",
        "複数ファイルを一度に扱え、ファイルごとにサムネイルとダウンロードボタンが表示されます。",
        "変換はDedicated Worker内でWebAssemblyを使って行われ、アップロードは発生しません。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "HEIC/HEIFファイルを1件以上選択、またはドラッグ&ドロップします。",
        "各ファイルの変換が完了するのを待ちます(1件ずつ順番に処理されます)。",
        "変換後のJPGをプレビューし、個別またはまとめてダウンロードします。",
        "別の画像からやり直したい場合は、一覧からファイルを削除します。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "実際にHEIC/HEIFと判定されたファイルのみが対象で、構造が似ているAVIF等は対象外として拒否されます。",
        "出力の品質は固定で、このページから調整することはできません。",
        "JPGへの再エンコードにより、元のEXIF情報(向き・位置情報を含む)は結果として失われます。このページはそれらを保持・復元するものではありません。",
        "50MBを超えるファイルや、極端に大きい画素数の画像は安全のため拒否されます。",
        "ブラウザがWorker・WebAssembly・OffscreenCanvasのいずれかに対応していない場合、このツールは動作しません。",
      ],
      technicalNote: [
        [
          {
            type: "text",
            text: "この機能は、GNU Lesser General Public License version 3(LGPL v3)で提供されるlibheif 1.19.7・libde265 1.0.15を含むWebAssemblyを使用しています。ライセンスの詳細、対応ソース、再ビルド・再リンク手順は",
          },
          {
            type: "pageLink",
            page: "licenses",
            anchor: "heic-heading",
            label: "オープンソースライセンス一覧",
          },
          { type: "text", text: "、および" },
          {
            type: "externalLink",
            href: "/source/filefit-heic-decoder-1.0.0-source.tar.gz",
            label: "対応ソースpackage",
          },
          {
            type: "text",
            text: "でご確認いただけます。このpackageはLimiFileの技術・ライセンス自己レビューに基づいて提供しており、法的助言または法的十分性の保証ではありません。",
          },
        ],
      ],
      specsHeading: SPECS_HEADING,
      specs: [
        { label: "入力", value: "HEIC・HEIF(拡張子ではなくファイル構造から判定)" },
        { label: "出力", value: "共有向けの固定品質のJPG" },
        { label: "同時処理", value: "複数可(1件ごとにサムネイルとダウンロード)" },
        { label: "処理場所", value: "この端末上のDedicated Worker(WebAssembly)" },
        { label: "サーバー送信", value: "行いません" },
        { label: "デコーダ", value: "libheif 1.19.7 / libde265 1.0.15" },
      ],
      privacyHeading: PRIVACY_HEADING,
      privacyNote:
        "HEICのデコードとJPGへのエンコードは、いずれもブラウザ内のDedicated Worker内で行われます。写真がLimiFileのサーバーや第三者へ送信されることはありません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "iPhoneの写真が一部のアプリやサイトで開けないのはなぜですか?",
          answer:
            "多くの非Apple製アプリや古いソフトウェアはHEIC/HEIFに対応していません。JPGへ変換することでほぼどこでも開けるようになります。",
        },
        {
          question: "変換後のJPGに位置情報やカメラ情報は残りますか?",
          answer:
            "残りません。JPGへの変換は画像を再エンコードするため、結果として元のEXIF情報(位置情報を含む)は失われます。ただしこのページは専用のメタデータ削除機能ではありません。",
        },
        {
          question: "複数のHEIC写真を同時に変換できますか?",
          answer:
            "複数ファイルをまとめて選択できますが、変換はバックグラウンドで1件ずつ順番に行われます。",
        },
        {
          question: "一部のファイルだけ変換に失敗するのはなぜですか?",
          answer:
            "実際にはHEIC/HEIFでない、サイズ上限を超えている、画素数が大きすぎる等が考えられます。他のファイルの変換には影響しません。",
        },
        {
          question: "このツールはサードパーティ製のコードを使っていますか?",
          answer:
            "はい。HEICのデコードには、LGPL v3ライセンスのlibheif・libde265をWebAssemblyへビルドしたものを使用しています。詳細はオープンソースライセンス一覧と対応ソースpackageをご覧ください。",
        },
        {
          question: "変換中に写真がサーバーへ送信されることはありますか?",
          answer:
            "ありません。変換はブラウザ内のDedicated Worker内で行われ、画像がどこかへ送信されることはありません。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-image", label: "画像を圧縮する" },
        { page: "compress-image-to-500kb", label: "500KB以下に圧縮" },
        { page: "remove-exif", label: "メタデータを削除" },
        { page: "png-to-jpg", label: "PNGをJPGに変換" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "compress-image": {
      intro: [
        {
          type: "text",
          text: "JPEG・HEIC・WebP画像を、指定したKB・MB単位の目標容量へ向けて、ブラウザから出ることなく圧縮します。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "JPEG・静止WebPはそのまま、HEIC/HEIFはまずJPEGへ変換してから圧縮します。",
        "目標容量は10KBから50MBまでの範囲で、KB・MB単位で自由に指定できます。",
        "まず品質を調整し、それだけで目標に届かない場合のみ画像の寸法を縮小します。",
        "出力形式は入力に対応します(JPEG・HEIC由来はJPEG、WebPはWebP)。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "JPEG・HEIC/HEIF・WebP画像を選択します。",
        "目標容量をKB・MBで入力するか、プリセットから選びます。",
        "圧縮を実行し、結果を待ちます。",
        "ダウンロード前に、出力容量とプレビューを元画像と比較します。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "指定容量への到達は保証されません。到達できない場合は、そのまま大きいファイルを返すのではなく「未達」として明示されます。",
        "PNGはこのページでは対象外です。PNG指定容量圧縮をご利用ください。",
        "アニメーションWebPは対象外で、圧縮前に拒否されます。",
        "HEICの入力ファイル上限は50 MiB（52,428,800バイト）です。",
        "JPEG・静止WebPはすでに上限以下なら再圧縮しません。HEIC/HEIFは先にJPGに変換します。",
        "圧縮により画質が変化し、場合によっては画像の寸法も変化します。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote:
        "圧縮はブラウザ内のDedicated Worker内で、Canvas・OffscreenCanvasを使って行われます。画像がサーバーへアップロードされることはありません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "目標容量に届かない場合はどうなりますか?",
          answer:
            "上限以下にできなかった場合、保存できる出力はありません。提出先の上限は変えず、寸法条件に合う範囲でピクセル寸法が小さい元画像をお試しください。別形式は提出先が受け付ける場合だけお試しください。",
        },
        {
          question: "このページでPNGを圧縮できますか?",
          answer: "できません。PNGのまま圧縮したい場合はPNG指定容量圧縮をご利用ください。",
        },
        {
          question: "圧縮すると写真の見た目は変わりますか?",
          answer:
            "変わる場合があります。まず品質を調整し、それだけで目標容量に届かない場合のみ寸法を縮小します。",
        },
        {
          question: "このページと500KB圧縮ページの違いは何ですか?",
          answer:
            "このページは目標容量を自由に指定できます。500KB圧縮ページは固定の500KBをワンタップで適用し、PNGにも対応しています。",
        },
        {
          question: "アニメーションWebPには対応していますか?",
          answer: "対応していません。圧縮を始める前に検出して拒否されます。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-image-to-500kb", label: "500KB以下に圧縮" },
        { page: "compress-png", label: "PNG指定容量圧縮" },
        { page: "remove-exif", label: "メタデータを削除" },
        { page: "webp-to-jpg", label: "WebPをJPGに変換" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [{ page: "compress-image-to-1mb", label: "画像を1MB以下に圧縮" }],
    },
    "compress-image-to-500kb": {
      intro: [
        {
          type: "text",
          text: "フォームにアップロードする画像が500KBを超えていますか？画像を選ぶと、設定なしで500,000バイト以下を目指して圧縮できます。アップロード前に、出力が提出先の条件に合うか確認してください。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "JPEG・HEIC/HEIF(先にJPEGへ変換)・WebP・PNGを1つのページでまとめて扱えます。",
        "すべてのファイルに対して、正確に500KB(500,000 bytes)の固定目標を使用します。設定項目はありません。",
        "JPEG・WebP・PNGは元の形式を維持します。HEIC/HEIFは先にJPEGへ変換します。",
        "形式が混在していても、結果を安定させるため1件ずつ順番に処理します。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "JPEG・HEIC/HEIF・WebP・PNG画像を1件以上選択します。",
        "各ファイルで圧縮を実行します(500KBの目標は自動的に適用されます)。",
        "出力の容量・形式・ピクセル寸法とプレビューを確認します。",
        "提出先の条件を満たす結果を保存します。上限を超えた結果は、容量条件を満たすファイルとして提出しないでください。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "固定目標は500KB（500,000 bytes）です。500 KiBは512,000バイトです。すべての画像が目標以下になることを保証するものではありません。圧縮でピクセル寸法が小さくなる場合があります。",
        "PNGの圧縮は色数削減によるため、半透明やグラデーション部分の見た目が変わる場合があります。",
        "アニメーションWebP・アニメーションPNG(APNG)はどちらも対象外です。",
        "対応形式の有効なJPEG・WebP・PNGがすでに500,000バイト以下なら、再エンコードしません。HEIC/HEIFは元の容量にかかわらず先にJPEGへ変換します。",
        "このページでは目標容量を変更できません。別の容量にしたい場合は容量指定圧縮またはPNG指定容量圧縮をご利用ください。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote: "選択した画像は端末上で処理され、LimiFileのサーバーにはアップロードされません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "500KB以下なら提出できますか？",
          answer:
            "容量だけでは判断できません。提出先が認める形式・ピクセル寸法・正確な容量上限を確認してください。500KB未満（500,000バイト未満）の指定なら、ちょうど500,000バイトのファイルは条件を満たしません。",
        },
        {
          question: "PNGを圧縮すると自動的にWebPに変換されますか?",
          answer:
            "されません。このページではPNGのままです。提出先がJPGを指定している場合は、PNGをJPGに変換してからアップロード前に容量を確認してください。",
        },
        {
          question: "元の画像がすでに500KB以下だとどうなりますか？",
          answer:
            "対応形式の有効なJPEG・WebP・PNGが500,000バイト以下なら、再エンコードせず返します。HEIC/HEIFは元の容量にかかわらず先にJPEGへ変換します。",
        },
        {
          question: "JPEGとPNGを同じバッチで一緒に処理できますか?",
          answer: "できます。各ファイルはその形式に対応するエンジンで、1件ずつ順番に圧縮されます。",
        },
        {
          question: "500KB以下にならないときは？",
          answer:
            "目標に届かなかったことを示す警告がないか確認してください。保存できるPNG候補でも、上限を超えていれば容量条件を満たしません。丸め表示では500,000バイトをわずかに超えていても500 KBと表示される場合があるため、厳密な上限では保存ファイルの正確なバイト数を確認してください。提出先の寸法条件に合う範囲で、ピクセル寸法が小さい元画像を試せます。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-image", label: "JPEG・HEIC・WebPで別の容量を指定" },
        { page: "compress-png", label: "PNGのまま別の容量を指定" },
        { page: "png-to-jpg", label: "提出先がJPG指定の場合：PNGをJPGに変換" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [{ page: "compress-image-to-1mb", label: "画像を1MB以下に圧縮" }],
    },
    "compress-image-to-1mb": {
      intro: [
        {
          type: "text",
          text: "スマホの写真がフォームの1MB制限で送れないときに。画像を選び、「圧縮する」を押すと、設定を変えずに1,000,000バイト以下を目指せます。容量に加えて、提出先が求める形式・寸法も確認しましょう。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "目標は1MB（1,000,000バイト）で固定。数値や単位の入力は不要です。",
        "JPEG・WebP・PNGは元の形式を維持し、HEIC/HEIFは先にJPEGへ変換します。",
        "形式が混在していても1件ずつ順番に処理し、結果の容量・形式・ピクセル寸法を画像ごとに確認できます。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "提出したい画像を選び、「圧縮する」を押します。",
        "結果が1MB以下か、出力形式と縦横の寸法が提出先の指定に合うかを確認します。",
        "プレビューで向き・縦横比・文字や顔の見え方を確認してから結果を保存します。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "このページの1MBは1,000,000バイトです。1MiB（1,048,576バイト）とは異なります。提出先の上限と「以下」か「未満」かを確認してください。",
        "すべての画像が1MB以下になるとは限りません。容量を満たしても、提出先が指定した形式・寸法・縦横比には自動では合わせません。",
        "圧縮により寸法が小さくなる場合があります。PNGでは色数削減により、透過のある部分やグラデーションの見た目が変わることがあります。",
        "アニメーションWebPとアニメーションPNG（APNG）には対応していません。",
        "有効なJPEG・WebP・PNGが初めから上限以下なら再エンコードしません。HEIC/HEIFは元の容量にかかわらず先にJPEGへ変換します。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote: "選択した画像は端末上で処理され、LimiFileのサーバーにはアップロードされません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "1MB以下と1MB未満は同じですか？",
          answer:
            "違います。1MBを1,000,000バイトとする場合、ぴったり1,000,000バイトは「以下」には入りますが、「未満」には入りません。厳密な上限は丸めた容量ではなく、実際のバイト数で確認してください。",
        },
        {
          question: "iPhoneのHEIC写真はJPEGで保存できますか？",
          answer:
            "はい。HEIC/HEIFは先にJPEGへ変換し、その結果で1MB以下を目指します。JPEG指定のフォームでは、容量だけでなく出力がJPEGになっていることも確認してください。",
        },
        {
          question: "小さいPNGなら、JPEG指定のフォームにそのまま提出できますか？",
          answer:
            "このページはPNGをPNGのまま扱います。サイズが上限内でもJPEG指定には合いません。先にJPEGに変換し、変換後の容量・寸法・背景の見え方を確認してください。",
        },
        {
          question: "容量の条件を満たせば、縦長の写真の指定にも合いますか？",
          answer:
            "容量と縦横比は別の条件です。結果の幅と高さを見て、提出先が求める向き・縦横比・ピクセル寸法に合っているかを確認してください。",
        },
        {
          question: "1MB以下にならなかったらどうすればいいですか？",
          answer:
            "上限を超えたPNG候補は、保存できても容量条件を満たしていません。上限を変えたり、そのまま提出したりせず、提出先が許容する寸法の範囲で小さい元画像を試してください。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-image", label: "JPEG・HEIC・WebPで別の容量を指定" },
        { page: "compress-png", label: "PNGのまま別の容量を指定" },
        { page: "compress-image-to-500kb", label: "画像を500KB以下に圧縮" },
        { page: "png-to-jpg", label: "JPEG指定の場合：PNGをJPGに変換" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "remove-exif": {
      intro: [
        {
          type: "text",
          text: "JPEG・HEIC画像から、位置情報・カメラ情報・撮影日時などのメタデータを、画像を再エンコードせずに削除します。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "JPEGはそのまま、HEIC/HEIFはまずJPEGへ変換してから対象になります。",
        "画像を再エンコードするのではなく、JPEGのメタデータ部分だけをバイト単位で編集するため、画素データは変更されません。",
        "EXIF(位置情報を含む)・XMP・埋め込みサムネイル・Photoshop/IPTC情報・コメント部分を削除します。",
        "必要な場合に限り、写真が回転して見えないよう最小限の向き情報を残し、色を正しく保つためICCカラープロファイルも残します。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "JPEGまたはHEIC/HEIF写真を1件以上選択します。",
        "各ファイルでメタデータ削除を実行します。",
        "結果パネルで、向き情報・カラープロファイルが保持されたかを確認します。",
        "処理済みファイルをダウンロードします。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "対象はJPEGとHEIC/HEIFのみで、PNG・WebPはこのページでは対応していません。",
        "このツールは必要な場合に限り1つの向き情報とICCカラープロファイルを意図的に残すため、文字通りすべてを削除するわけではありません。",
        "ファイル名や画像そのものの内容はメタデータではなく、このツールの対象外です。",
        "考えられるすべての識別情報が削除されることを保証するものではありません。",
        "画素データを再エンコードしないため、画像の寸法は変化しません。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote:
        "メタデータ削除は、Canvasによる再エンコードではなく直接のバイト編集として、ブラウザ内のDedicated Worker内で行われます。画像がサーバーへアップロードされることはありません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "位置情報(GPS)は削除されますか?",
          answer: "はい。GPSを含むEXIF情報は既定で削除されます。",
        },
        {
          question: "処理後に写真が変な向きで表示されませんか?",
          answer:
            "されません。元の画像に既定と異なる向き情報があった場合は、正しい向きで表示されるよう最小限の向き情報が残されます。",
        },
        {
          question: "これは完全な匿名化と言えますか?",
          answer:
            "いいえ。位置情報・カメラ情報・撮影日時などの識別情報は削除されますが、画像そのものの内容には触れておらず、識別情報が一切残らないことを保証するものではありません。",
        },
        {
          question: "なぜ結果にカラープロファイルが残っているのですか?",
          answer:
            "ICCカラープロファイルは、利用者を特定する情報ではなく色の表示に関わる情報のため、意図的に残しています。",
        },
        {
          question: "PNGにも使えますか?",
          answer: "使えません。このページはJPEGとHEIC/HEIFのみに対応しています。",
        },
        {
          question: "メタデータを削除すると画質は変わりますか?",
          answer:
            "変わりません。このツールは画像を再エンコードしないため、画素データも寸法もそのまま維持されます。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "heic-to-jpg", label: "HEICをJPGに変換" },
        { page: "compress-image", label: "画像を圧縮する" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "png-to-webp": {
      intro: [
        {
          type: "text",
          text: "PNG画像を、透過を維持したまま、高画質・標準・軽量の3段階から選んでブラウザ内でWebPへ変換します。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "実際のファイル構造からPNGのみを判定して受け付けます。",
        "高画質・標準・軽量のいずれかを選んでWebPへ変換します(目標容量を探索する処理ではありません)。",
        "画像の寸法は維持され、このツールが寸法を変更することはありません。",
        "透過を維持したまま変換されるよう作られています。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "PNG画像を1件以上選択します。",
        "高画質・標準・軽量のいずれかの品質を選びます。",
        "変換を実行し、出力容量を元のファイルと比較します。",
        "WebPファイルをダウンロードします。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "対象はPNGのみで、JPEG・HEIC・WebPはこのページの入力として対応していません。",
        "アニメーションPNG(APNG)は検出され拒否されます。このツールは静止画像専用です。",
        "固定品質での変換であり、目標容量を探索する処理ではありません。特定の出力サイズが必要な場合、このページでは直接指定できません。",
        "すべての画像でファイルサイズが必ず小さくなるとは限りません。",
        "このツールが画像の寸法を変更することはありません。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote:
        "変換はブラウザ内のDedicated Worker内でCanvasを使って行われます。画像がサーバーへアップロードされることはありません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "PNGの透過は変換後も維持されますか?",
          answer: "はい。WebPへの出力まで透過が維持されるよう作られています。",
        },
        {
          question: "アニメーションPNGも変換できますか?",
          answer: "できません。アニメーションPNG(APNG)は変換前に検出され拒否されます。",
        },
        {
          question: "どの品質を選べばよいですか?",
          answer:
            "標準が既定でバランスの良い設定です。保存用途には高画質を、ファイルサイズを優先する場合は軽量を選んでください。",
        },
        {
          question: "必ずファイルサイズが小さくなりますか?",
          answer:
            "多くのPNGはWebPへ変換すると小さくなりますが、すべての画像で保証されるわけではありません。",
        },
        {
          question: "品質プリセットではなく特定の出力サイズを指定できますか?",
          answer: "このページではできません。固定品質での変換で、目標容量の探索は行っていません。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-png", label: "PNG指定容量圧縮" },
        { page: "compress-image", label: "画像を圧縮する" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "compress-png": {
      intro: [
        {
          type: "text",
          text: "提出先でPNG形式と容量上限の両方が指定されているときに。PNGのまま、指定したKB・MB以下を目指します。圧縮後は容量と画像寸法を確認できます。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "入力も出力もPNGです。WebPなどへ自動変換しません。",
        "まず元の寸法で色数を減らし、上限以下に収まる候補がなければ寸法の縮小を試します。",
        "透明な背景に対応しています。半透明やグラデーションの見た目は変わる場合があります。",
        "目標は10 KB〜50 MB。1 KBは1,000バイト、1 MBは1,000,000バイトです。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "PNG画像を選びます。複数枚を選択できます。",
        "画像ごとに上限をKB・MBで入力するか、100 KB、200 KB、500 KB、1 MB、2 MBのプリセットを選びます。",
        "圧縮後、結果の正確な出力バイト数と容量上限を比較し、出力寸法も確認してください。",
        "未達の候補は保存できても上限を超えているため、そのまま提出しないでください。提出先の寸法条件に合う範囲で、ピクセル寸法が小さい元画像を試してください。別形式は提出先が許す場合だけ使ってください。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "指定容量への到達は保証されません。未達時に保存できるのは、有効な候補が得られた場合だけです。",
        "アニメーションPNG（APNG）は対象外です。PNGの入力ファイル上限は50 MiB（52,428,800バイト）です。画像寸法が処理上限を超える場合も使えません。",
        "色数の削減で半透明やグラデーションの見た目が変わり、処理によっては画像寸法も小さくなります。",
        "圧縮の実行中は1枚あたり約18秒で打ち切られる場合があります。タイムアウト時は保存できる結果がありません。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote: "選択した画像は端末上で処理され、LimiFileのサーバーにはアップロードされません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "透過したPNGも圧縮できますか？",
          answer:
            "はい。出力もPNGですが、色数の削減や寸法の縮小で、半透明の縁やグラデーションが変わる場合があります。保存前にプレビューを確認してください。",
        },
        {
          question: "目標容量に届かない場合はどうなりますか？",
          answer:
            "未達の警告が表示されます。有効な候補があれば保存できますが、上限を超えているため、そのまま提出しないでください。",
        },
        {
          question: "元のPNGがすでに上限以下ならどうなりますか？",
          answer:
            "読み込める静止PNGなら、上限と同じ容量の場合も含め、再圧縮せず元ファイルをそのまま使えます。",
        },
        {
          question: "PNGが自動的にWebPへ変わることはありますか？",
          answer:
            "いいえ。常にPNGのままです。提出先がWebPを受け付ける場合だけ、別のPNG→WebPツールも選べます。",
        },
        {
          question: "アニメーションPNGにも使えますか？",
          answer: "いいえ。アニメーションPNG（APNG）は圧縮対象外です。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "png-to-webp", label: "PNGをWebPに変換（WebPが使える場合）" },
        { page: "compress-image", label: "JPEG・HEIC・WebPを容量指定で圧縮" },
        { page: "png-to-jpg", label: "PNGをJPGに変換（JPGが使え、透過が不要な場合）" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "png-to-jpg": {
      intro: [
        {
          type: "text",
          text: "PNG画像を、高画質・標準・軽量の3段階からブラウザ内でJPG（JPEG）へ変換します。JPGは透明を保持できないため、変換前に選んだ背景色(既定は白)で透明部分を塗りつぶします。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "実際のファイル構造からPNGのみを判定して受け付けます。",
        "高画質・標準・軽量のいずれかを選んでJPGへ変換します(目標容量を探索する処理ではありません)。",
        "JPGにはアルファチャンネルが無いため、透明部分は選んだ背景色(既定は白)で塗りつぶします。",
        "画像の寸法は維持され、このツールが寸法を変更することはありません。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "PNG画像を1件以上選択します。",
        "高画質・標準・軽量のいずれかの品質を選びます。",
        "透明部分の背景色を選ぶか、既定の白のままにします。",
        "変換を実行し、JPGファイルをダウンロードします。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "対象はPNGのみで、JPEG・HEIC・WebPはこのページの入力として対応していません。",
        "アニメーションPNG(APNG)は検出され拒否されます。このツールは静止画像専用です。",
        "JPGには透明が無いため、透明・半透明の画素は選んだ背景色へ統合され、変換後に元へ戻すことはできません。",
        "固定品質での変換であり、目標容量を探索する処理ではありません。特定の出力サイズが必要な場合、このページでは直接指定できません。",
        "このツールが画像の寸法を変更することはありません。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote:
        "変換はブラウザ内のDedicated Worker内でCanvasを使って行われます。画像がサーバーへアップロードされることはありません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "PNGの透明部分はどうなりますか?",
          answer:
            "JPGは透明を保存できないため、透明・半透明の画素は変換前に選んだ背景色(既定は白)で塗りつぶされます。",
        },
        {
          question: "背景色は変更できますか?",
          answer:
            "できます。変換パネルのカラーピッカーで変換前に選べます。変更しない場合は白が使われます。",
        },
        {
          question: "アニメーションPNGも変換できますか?",
          answer: "できません。アニメーションPNG(APNG)は変換前に検出され拒否されます。",
        },
        {
          question: "どの品質を選べばよいですか?",
          answer:
            "標準が既定でバランスの良い設定です。保存用途には高画質を、ファイルサイズを優先する場合は軽量を選んでください。",
        },
        {
          question: "WebPではなくJPGを選ぶ理由は何ですか?",
          answer:
            "JPGは最も広く対応している画像形式です。透明を保持したい場合は、背景色で塗りつぶされるJPGではなくPNG→WebP変換をご利用ください。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "png-to-webp", label: "PNGをWebPに変換する" },
        { page: "compress-png", label: "PNGのまま圧縮する" },
        { page: "compress-image", label: "JPGをさらに圧縮する" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "webp-to-jpg": {
      intro: [
        {
          type: "text",
          text: "WebP画像を、高画質・標準・軽量の3段階からブラウザ内でJPG（JPEG）へ変換します。透明部分は選んだ背景色(既定は白)で塗りつぶされ、アニメーションWebPは検出され拒否されます。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "実際のファイル構造からWebPのみを判定して受け付けます(通常WebP・透明WebPの両方に対応)。",
        "高画質・標準・軽量のいずれかを選んでJPGへ変換します(目標容量を探索する処理ではありません)。",
        "JPGにはアルファチャンネルが無いため、透明部分は選んだ背景色(既定は白)で塗りつぶします。",
        "画像の寸法は維持され、このツールが寸法を変更することはありません。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "WebP画像を1件以上選択します。",
        "高画質・標準・軽量のいずれかの品質を選びます。",
        "透明部分の背景色を選ぶか、既定の白のままにします。",
        "変換を実行し、JPGファイルをダウンロードします。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "対象はWebPのみで、JPEG・HEIC・PNGはこのページの入力として対応していません。",
        "アニメーションWebPは変換前に検出され拒否されます。このツールは1枚の静止画像のみを変換し、アニメーションの維持は試みません。",
        "JPGには透明が無いため、透明・半透明の画素は選んだ背景色へ統合され、変換後に元へ戻すことはできません。",
        "固定品質での変換であり、目標容量を探索する処理ではありません。特定の出力サイズが必要な場合、このページでは直接指定できません。",
        "このツールが画像の寸法を変更することはありません。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote:
        "変換はブラウザ内のDedicated Worker内でCanvasを使って行われます。画像がサーバーへアップロードされることはありません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "WebPの透明部分は維持されますか?",
          answer:
            "維持されません。JPGは透明を保存できないため、透明・半透明部分は変換前に選んだ背景色(既定は白)で塗りつぶされます。",
        },
        {
          question: "アニメーションWebPも変換できますか?",
          answer:
            "できません。アニメーションWebPは変換前に検出され拒否されます。静止画のWebPのみが変換対象で、アニメーションを維持する処理は行いません。",
        },
        {
          question: "背景色は変更できますか?",
          answer:
            "できます。変換パネルのカラーピッカーで変換前に選べます。変更しない場合は白が使われます。",
        },
        {
          question: "どの品質を選べばよいですか?",
          answer:
            "標準が既定でバランスの良い設定です。保存用途には高画質を、ファイルサイズを優先する場合は軽量を選んでください。",
        },
        {
          question: "WebPをJPGに変換する理由は何ですか?",
          answer: "JPGはWebPに対応していない古いアプリやサービスを含め、幅広い環境で開けます。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-image", label: "JPGをさらに圧縮する" },
        { page: "heic-to-jpg", label: "HEICをJPGに変換する" },
        { page: "png-to-jpg", label: "PNGをJPGに変換する" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
    "resize-and-compress-image": {
      intro: [
        {
          type: "text",
          text: "提出フォームや納品指示に寸法や容量条件があるときに。幅・高さの厳密指定と、縦横比を維持する寸法上限を選べます。容量の上限または範囲を指定し、JPG・PNG・WebPの実ファイルを確認して保存できます。",
        },
      ],
      featuresHeading: FEATURES_HEADING,
      features: [
        "厳密な幅・高さ、または幅・高さの片方もしくは両方の上限をpxで指定し、容量の上限と任意の下限をKBまたはMBで設定します。",
        "元画像全体を収めます。厳密指定で余白や拡大が必要なら事前に確認し、上限指定では縦横比を保ち、拡大も余白も加えません。",
        "出力ファイルの幅、高さ、容量、形式を別々に実測して表示します。",
      ],
      howToHeading: HOW_TO_HEADING,
      howToSteps: [
        "提出先の案内で必要なピクセル寸法、容量上限、ファイル形式を確認します。",
        "JPEG・HEIC・静止PNG・静止WebPを選び、寸法の指定方法と容量上限を入力します。寸法の上限は片側だけでも指定できます。容量は「以下」「未満」を選び、必要に応じて下限と出力形式を設定します。",
        "余白や拡大の案内が表示されたら、提出条件と照らして許可するか判断します。",
        "処理後に各条件の判定と見た目を確認します。容量範囲外の候補は提出に使用しないでください。",
      ],
      limitationsHeading: LIMITATIONS_HEADING,
      limitations: [
        "入力は1枚50 MiBまでのJPEG・HEIC・静止PNG・静止WebPです。アニメーションPNG・WebPは処理できません。",
        "幅・高さは各1〜8,000 pxかつ安全な総画素数の範囲内、容量の上限・下限は1〜50,000,000 Bの整数です。切り抜きには対応していません。",
        "寸法を固定し、JPG・WebPでは限られた品質候補を試します。PNGは調整後の画素を可逆圧縮します。すべての容量範囲を満たせるとは限りません。",
        "画像の内容、背景、加工可否など、提出先の他の要件も確認してください。判定は提出先での受理を保証するものではありません。",
      ],
      technicalNote: [],
      specsHeading: SPECS_HEADING,
      specs: [],
      privacyHeading: PRIVACY_HEADING,
      privacyNote: "選択した画像は端末上で処理され、LimiFileのサーバーにはアップロードされません。",
      faqHeading: FAQ_HEADING,
      faq: [
        {
          question: "「100 KB以下」と幅・高さの指定がある場合は？",
          answer:
            "両方のピクセル寸法と100 KBを入力します。このツールでは100 KB＝100,000 Bで、ちょうど100,000 Bも上限内です。ちょうど100 KBを含めない場合は「未満」を選びます。必要なら下限も入力できます。",
        },
        {
          question: "縦長の写真を正方形にすると、上下が切れますか？",
          answer:
            "切り抜きません。縦横比を保って中央に配置し、空いた部分を白い余白にします。必要な余白は処理前に表示します。",
        },
        {
          question: "透過PNGやWebPは使えますか？",
          answer:
            "静止PNG・WebPは使えます。JPGでは透明部分が白になり、PNG・WebPは透明部分を保ちます。同意した余白自体は白です。アニメーションPNG・WebPは処理できません。",
        },
        {
          question: "指定した容量に収まらないときは？",
          answer:
            "指定または算出した出力寸法は変えません。試した範囲で条件を満たせなかった場合は、確認用候補に容量の不足または超過を表示します。容量を増やすためのデータ追加は行いません。",
        },
        {
          question: "すべての条件を満たせば、提出先でも受理されますか？",
          answer:
            "受理の保証はありません。被写体、背景、加工の許否などは判定しないため、提出先の案内も確認してください。",
        },
      ],
      relatedHeading: RELATED_HEADING,
      relatedLinks: [
        { page: "compress-image", label: "寸法指定なしで容量を目指す" },
        { page: "heic-to-jpg", label: "iPhoneのHEICを先にJPGに変換" },
        { page: "compress-png", label: "PNGのまま圧縮する" },
      ],
      popularSizesHeading: POPULAR_SIZES_HEADING,
      popularSizesLinks: [],
    },
  },
};
