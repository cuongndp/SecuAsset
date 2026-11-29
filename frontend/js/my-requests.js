
document.addEventListener("DOMContentLoaded", function () {

    // Dữ liệu yêu cầu (hiện tại đang để trống)
    let requests = [];

    const table = document.getElementById("requestTable");
    const searchInput = document.getElementById("searchRequest");
    const requestCount = document.getElementById("requestCount");

    // Hiển thị danh sách
    function renderRequests(data) {

        requestCount.textContent = data.length + " yêu cầu";

        if (data.length === 0) {
            table.innerHTML = `
                <tr>
                    <td colspan="9" class="empty-state">
                        Không tìm thấy bản ghi phù hợp.
                    </td>
                </tr>
            `;
            return;
        }

        table.innerHTML = data.map(item => `
            <tr>
                <td>${escapeHTML(item.image || "—")}</td>
                <td>${escapeHTML(item.name)}</td>
                <td>${escapeHTML(item.type)}</td>
                <td>${escapeHTML(item.quantity)}</td>
                <td>${escapeHTML(item.location)}</td>
                <td>${escapeHTML(item.expectedDate)}</td>
                <td>${escapeHTML(item.requestDate)}</td>
                <td>${escapeHTML(item.cpu || "—")}</td>
                <td>
                    <button class="view-btn"
                        data-id="${escapeHTML(item.id)}">
                        Xem
                    </button>
                </td>
            </tr>
        `).join("");
    }

    // Tránh chèn HTML không an toàn từ dữ liệu
    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, char => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[char]);
    }

    // Tìm kiếm
    searchInput.addEventListener("input", function () {

        const keyword = this.value.toLowerCase().trim();

        const filtered = requests.filter(item =>
            item.name.toLowerCase().includes(keyword) ||
            item.type.toLowerCase().includes(keyword) ||
            item.location.toLowerCase().includes(keyword)
        );

        renderRequests(filtered);
    });

    // Xóa tìm kiếm
    document.getElementById("clearSearch")
        .addEventListener("click", function () {

            searchInput.value = "";
            renderRequests(requests);
            searchInput.focus();
        });

    // Làm mới danh sách
    document.getElementById("refreshBtn")
        .addEventListener("click", function () {

            searchInput.value = "";
            renderRequests(requests);

            this.textContent = "✓";

            setTimeout(() => {
                this.textContent = "⟳";
            }, 800);
        });

    // Xuất CSV
    document.getElementById("exportBtn")
        .addEventListener("click", function () {

            if (requests.length === 0) {
                alert("Hiện chưa có dữ liệu để xuất!");
                return;
            }

            const headers = [
                "Tên mục",
                "Loại",
                "Số lượng",
                "Vị trí",
                "Ngày dự kiến nhận phòng",
                "Ngày yêu cầu",
                "CPU"
            ];

            const rows = requests.map(item => [
                item.name,
                item.type,
                item.quantity,
                item.location,
                item.expectedDate,
                item.requestDate,
                item.cpu
            ]);

            const csv = "\uFEFF" + [headers, ...rows]
                .map(row => row.map(value =>
                    '"' + String(value ?? "").replace(/"/g, '""') + '"'
                ).join(","))
                .join("\r\n");

            const blob = new Blob([csv], {
                type: "text/csv;charset=utf-8;"
            });

            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");

            link.href = url;
            link.download = "yeu-cau-cua-toi.csv";
            link.click();

            URL.revokeObjectURL(url);
        });

    // In danh sách
    document.getElementById("printBtn")
        .addEventListener("click", function () {
            window.print();
        });

    // Toàn màn hình
    document.getElementById("fullscreenBtn")
        .addEventListener("click", async function () {

            const card = document.querySelector(".request-card");

            try {
                if (!document.fullscreenElement) {
                    await card.requestFullscreen();
                } else {
                    await document.exitFullscreen();
                }
            } catch (error) {
                alert("Không thể bật chế độ toàn màn hình.");
            }
        });

    // Xử lý nút xem
    table.addEventListener("click", function (event) {

        const button = event.target.closest(".view-btn");

        if (!button) return;

        const item = requests.find(
            item => String(item.id) === button.dataset.id
        );

        if (item) {
            alert("Thông tin yêu cầu: " + item.name);
        }
    });

    // Khởi tạo
    renderRequests(requests);

});
