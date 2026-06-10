const { createApp } = Vue;

createApp({
    data() {
        return {
            selectedFiles: [],
            mode: 1,
            threads: 3,          // выбранное количество потоков (пока UI)
            isProcessing: false,
            tasks: [],           // { task_id, filename, state, progress, result, error }
            pollingInterval: null
        }
    },
    computed: {
        allDone() {
            return this.tasks.length > 0 && this.tasks.every(t => t.state === 'SUCCESS' || t.state === 'FAILURE');
        }
    },
    mounted() {
        // очистка при уходе со страницы
        window.addEventListener('beforeunload', this.stopPolling);
    },
    beforeUnmount() {
        this.stopPolling();
    },
    methods: {
        triggerUpload() {
            document.getElementById('fileInput').click();
        },
        addMoreFiles() {
            document.getElementById('fileInput').click();
        },
        handleFileSelect(e) {
            const files = Array.from(e.target.files);
            const validFiles = files.filter(f => {
                const ext = f.name.split('.').pop().toLowerCase();
                return ext === 'docx' || ext === 'zip';
            });
            if (validFiles.length < files.length) {
                Toastify({ text: '⚠️ Пропущены файлы неверного формата', duration: 3000, gravity: 'bottom', position: 'right' }).showToast();
            }
            this.selectedFiles = [...this.selectedFiles, ...validFiles];
            this.tasks = [];
            e.target.value = '';
        },
        handleDrop(e) {
            const files = Array.from(e.dataTransfer.files);
            const validFiles = files.filter(f => {
                const ext = f.name.split('.').pop().toLowerCase();
                return ext === 'docx' || ext === 'zip';
            });
            if (validFiles.length < files.length) {
                Toastify({ text: '⚠️ Пропущены файлы неверного формата', duration: 3000, gravity: 'bottom', position: 'right' }).showToast();
            }
            this.selectedFiles = [...this.selectedFiles, ...validFiles];
            this.tasks = [];
        },
        removeFile(idx) {
            this.selectedFiles.splice(idx, 1);
            this.tasks = [];
        },
        resetAll() {
            this.selectedFiles = [];
            this.tasks = [];
            this.isProcessing = false;
            this.stopPolling();
            document.getElementById('fileInput').value = '';
        },
        startPolling() {
            this.stopPolling();
            this.pollingInterval = setInterval(() => {
                this.pollTasks();
            }, 500);
        },
        stopPolling() {
            if (this.pollingInterval) {
                clearInterval(this.pollingInterval);
                this.pollingInterval = null;
            }
        },
        async pollTasks() {
            const activeTasks = this.tasks.filter(t => t.state !== 'SUCCESS' && t.state !== 'FAILURE');
            if (activeTasks.length === 0) {
                this.stopPolling();
                return;
            }
            for (let task of activeTasks) {
                try {
                    const res = await fetch(`/api/task/${task.task_id}`);
                    const data = await res.json();
                    task.state = data.state;
                    task.progress = data.progress || 0;
                    task.result = data.result;
                    task.error = data.error;
                } catch (e) {
                    // игнорируем ошибки опроса
                }
            }
        },
        async processFiles() {
            if (this.selectedFiles.length === 0) return;

            this.isProcessing = true;
            this.tasks = [];

            const formData = new FormData();
            if (this.selectedFiles.length === 1) {
                formData.append('file', this.selectedFiles[0]);
            } else {
                formData.append('file', this.selectedFiles[0]);
                for (let i = 1; i < this.selectedFiles.length; i++) {
                    formData.append('file_' + i, this.selectedFiles[i]);
                }
                formData.append('multi', 'true');
            }
            formData.append('mode', this.mode);
            formData.append('threads', this.threads);   // пока не используется сервером

            try {
                const response = await fetch('/api/generate', { method: 'POST', body: formData });
                const data = await response.json();

                if (data.success) {
                    this.tasks = data.tasks.map(t => ({
                        task_id: t.task_id,
                        filename: t.filename,
                        state: 'PENDING',
                        progress: 0,
                        result: null,
                        error: null
                    }));
                    this.startPolling();
                    Toastify({ text: `✅ Задачи отправлены (${this.tasks.length})`, duration: 3000, gravity: 'bottom', position: 'right', style: { background: '#00A650' } }).showToast();
                } else {
                    Toastify({ text: '❌ ' + (data.error || 'Ошибка'), duration: 5000, gravity: 'bottom', position: 'right', style: { background: '#DC2626' } }).showToast();
                    this.isProcessing = false;
                }
            } catch (e) {
                Toastify({ text: '❌ Ошибка соединения с сервером', duration: 5000, gravity: 'bottom', position: 'right', style: { background: '#DC2626' } }).showToast();
                this.isProcessing = false;
            }
        },
        downloadZip() {
            // если есть готовые файлы, можно создать ZIP на лету, но пока просто соберём ссылки
            const readyTasks = this.tasks.filter(t => t.state === 'SUCCESS' && t.result && t.result.download_url);
            if (readyTasks.length > 1) {
                // запросим у сервера создание ZIP для этих файлов (нужен endpoint, пока просто скачаем первый)
                window.location.href = readyTasks[0].result.download_url;
            }
        },
        getProgressStyle(task) {
            return { width: task.progress + '%' };
        }
    }
}).mount('#app');