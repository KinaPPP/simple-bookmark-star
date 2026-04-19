let selectedFolderId = '1'; // デフォルトはブックマークバー

document.addEventListener('DOMContentLoaded', async () => {
  // 1. 現在のタブ情報を取得して入力欄にセット
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  document.getElementById('bm-title').value = tab.title;
  document.getElementById('bm-url').value = tab.url;

  // 2. 前回保存したフォルダIDを復元
  const data = await chrome.storage.local.get(['lastFolderId']);
  if (data.lastFolderId) {
    selectedFolderId = data.lastFolderId;
  }

  // 3. ツリー描画
  await renderTree();

  // 4. ボタンイベント
  document.getElementById('btn-save').addEventListener('click', saveBookmark);
  document.getElementById('btn-cancel').addEventListener('click', () => window.close());
  document.getElementById('btn-new-folder').addEventListener('click', createNewFolder);
});

async function renderTree() {
  const treeNodes = await chrome.bookmarks.getTree();
  const container = document.getElementById('tree-container');
  container.innerHTML = '';
  
  // Rootの下(1:ブックマークバー, 2:その他)を描画
  buildHtmlTree(treeNodes[0].children, container);
  
  // 記憶していたフォルダを選択状態にする
  const selectedEl = document.querySelector(`.folder-element[data-id="${selectedFolderId}"]`);
  if (selectedEl) {
    selectedEl.classList.add('selected');
    // 親階層をすべて開く
    let parent = selectedEl.parentElement;
    while (parent && parent !== container) {
      if (parent.tagName === 'DETAILS') parent.open = true;
      parent = parent.parentElement;
    }
    selectedEl.scrollIntoView({ block: 'center' });
  }
}

function buildHtmlTree(nodes, parentElement) {
  nodes.forEach(node => {
    if (node.url) return; // URLは飛ばしてフォルダのみ表示

    const hasChildFolders = node.children && node.children.some(child => !child.url);

    if (hasChildFolders) {
      const details = document.createElement('details');
      const summary = document.createElement('summary');
      summary.className = 'folder-element';
      summary.dataset.id = node.id;
      summary.innerHTML = `<span class="folder-icon">📁</span>${node.title}`;
      summary.addEventListener('click', () => selectFolder(node.id));
      details.appendChild(summary);

      const childrenContainer = document.createElement('div');
      buildHtmlTree(node.children, childrenContainer);
      details.appendChild(childrenContainer);
      parentElement.appendChild(details);
    } else {
      const div = document.createElement('div');
      div.className = 'folder-item folder-element';
      div.dataset.id = node.id;
      div.innerHTML = `<span class="folder-icon">📁</span>${node.title}`;
      div.addEventListener('click', () => selectFolder(node.id));
      parentElement.appendChild(div);
    }
  });
}

function selectFolder(id) {
  selectedFolderId = id;
  document.querySelectorAll('.folder-element').forEach(el => el.classList.remove('selected'));
  document.querySelector(`.folder-element[data-id="${id}"]`).classList.add('selected');
}

// 保存ボタン：選んだフォルダの一番上(index: 0)に追加
async function saveBookmark() {
  const title = document.getElementById('bm-title').value;
  const url = document.getElementById('bm-url').value;
  
  await chrome.bookmarks.create({
    parentId: selectedFolderId,
    title: title,
    url: url,
    index: 0
  });

  await chrome.storage.local.set({ lastFolderId: selectedFolderId });
  window.close();
}

// 新規フォルダ：選んだフォルダの一番上(index: 0)に作成
async function createNewFolder() {
  const folderName = prompt("新しいフォルダ名を入力してください:");
  if (!folderName) return;

  const newFolder = await chrome.bookmarks.create({
    parentId: selectedFolderId,
    title: folderName,
    index: 0
  });

  selectedFolderId = newFolder.id;
  await renderTree();
}