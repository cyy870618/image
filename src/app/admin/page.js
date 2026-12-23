'use client'
import { signOut } from "next-auth/react"
import Table from "@/components/Table"
import Gallery from "@/components/Gallery"
import { useState, useEffect, useCallback, useRef } from 'react';
import { ToastContainer, toast } from "react-toastify";
import Link from 'next/link'
// import { toast } from "react-toastify";




export default function Admin() {
  const [listData, setListData] = useState([])
  const [currentPage, setCurrentPage] = useState(1);
  const [searchTotal, setSearchTotal] = useState(0); // 初始化为0，因为初始时还没有搜索结果
  const [inputPage, setInputPage] = useState(1);
  const [view, setView] = useState('list'); // 'list' 或 'log'，默认为 'list'
  const [searchQuery, setSearchQuery] = useState('');
  const [categories, setCategories] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('全部');

  useEffect(() => {
    fetch('/api/admin/categories')
      .then((r) => r.json())
      .then((d) => { if (d?.success) setCategories(d.categories); })
      .catch(() => {});
  }, []);

  const requestSeq = useRef(0);

  const getListdata = useCallback(async (page, category = selectedCategory, query = searchQuery) => {
    const seq = ++requestSeq.current;
    try {
      const res = await fetch(`/api/admin/${view}`, {
        method: "POST",
        headers: {
          'Content-Type': 'application/json',
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/110.0.0.0 Safari/537.36",
        },
        body: JSON.stringify({
          page: (page - 1),
          query, // 传递搜索查询
          category, // 功能分类筛选
        })
      })
      const raw = await res.text()
      let res_data
      try {
        res_data = JSON.parse(raw)
      } catch {
        if (seq === requestSeq.current) toast.error('服务暂时不可用，请稍后刷新重试')
        return
      }
      // 丢弃过期请求的响应，避免切换分类/搜索时旧结果覆盖新结果
      if (seq !== requestSeq.current) return;
      if (!res_data?.success) {
        toast.error(res_data.message)
      } else {
        // 兜底：只保留符合当前分类的卡片，防止任何类别混显
        const safeData = view === 'list' && category !== '全部'
          ? res_data.data.filter((item) => (item.category || '其他') === category)
          : res_data.data;
        setListData(safeData)
        // 数据页用网格展示，每页 60 个正好铺满整行（列数 3/4/6/10 均可整除）；日志页仍按表格 10 条一页
        const pageSize = view === 'list' ? 60 : 10;
        const totalPages = Math.ceil(res_data.total / pageSize);
        setSearchTotal(totalPages);
      }

    } catch (error) {
      if (seq === requestSeq.current) toast.error(error.message)
    }

  }, [view, selectedCategory, searchQuery])


  useEffect(() => {
    getListdata(currentPage, selectedCategory, searchQuery)
  }, [currentPage, view, selectedCategory, getListdata]);

  // 分页控制按钮
  const handleNextPage = () => {
    const nextPage = currentPage + 1;
    if (nextPage > searchTotal) { // 检查下一页是否在总页数范围内
      toast.error('当前已为最后一页！')
    }
    if (nextPage <= searchTotal) { // 检查下一页是否在总页数范围内
      setCurrentPage(nextPage);
      setInputPage(nextPage)
    }

  };

  const handlePrevPage = () => {
    const prevPage = currentPage - 1;
    if (prevPage >= 1) { // 检查上一页是否在总页数范围内
      setCurrentPage(prevPage);
      setInputPage(prevPage)
      // searchVideo(prevPage);
    }

  };


  const handleJumpPage = () => {
    const page = parseInt(inputPage, 10);
    if (!isNaN(page) && page >= 1 && page <= searchTotal) {
      setCurrentPage(page);
    } else {
      toast.error('请输入有效的页码！');
    }
    // setInputPage(""); // 清空输入框
  };

  const handleViewToggle = () => {
    setView(view === 'list' ? 'log' : 'list');
    setCurrentPage(1); // 切换视图时重置到第一页
    setInputPage(1);
  };


  const handleSearch = (event) => {
    event.preventDefault();
    setCurrentPage(1);
    setInputPage(1);
    getListdata(1);
  };

  return (
    <>
      <div className="overflow-auto h-full flex w-full min-h-screen flex-col items-center justify-between">
        <header className="fixed top-0 h-[50px]  left-0 w-full border-b bg-white flex z-50 justify-center items-center">
          <div className="flex justify-between items-center w-full max-w-4xl px-4">
            <button className='text-white px-4 py-2  transition ease-in-out delay-150 bg-blue-500 hover:scale-110 hover:bg-indigo-500 duration-300  rounded '
              onClick={handleViewToggle}>
              切换到 {view === 'list' ? '日志页' : '数据页'}
            </button>
            <form onSubmit={handleSearch} className="flex items-center">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="border rounded p-2 w-32 sm:w-44 mr-2"
                placeholder="备注/地址/日期"
              />
              <button type="submit" className="text-white px-4 py-2 transition ease-in-out delay-150 bg-blue-500 hover:scale-110 hover:bg-indigo-500 duration-300 rounded">
                搜索
              </button>
            </form>
          </div>
          <Link href="/"  className="hidden sm:flex"> <button className="px-4 py-2 mx-2 w-28  sm:w-28 md:w-20 lg:w-16 xl:w-16  2xl:w-20 bg-blue-500 text-white rounded ">主页</button></Link>
          <button onClick={() => signOut({ callbackUrl: "/" })} className="px-4 py-2 mx-2 w-28  sm:w-28 md:w-20 lg:w-16 xl:w-16  2xl:w-20 bg-blue-500 text-white rounded ">登出</button>
        </header>

        <main className="my-[60px] w-full max-w-[1440px] px-2 sm:px-4">

          {view === 'list' && categories.length > 0 && (
            <div className="mb-3 flex flex-wrap gap-1.5">
              {[{ name: '全部', count: categories.reduce((a, b) => a + b.count, 0) }, ...categories].map((c) => (
                <button
                  key={c.name}
                  type="button"
                  onClick={() => {
                    setSelectedCategory(c.name);
                    setCurrentPage(1);
                    setInputPage(1);
                  }}
                  className={`rounded-full px-3 py-1 text-xs transition ${
                    selectedCategory === c.name
                      ? 'bg-blue-500 text-white shadow-sm'
                      : 'bg-white text-gray-600 border border-gray-200 hover:border-blue-400 hover:text-blue-600'
                  }`}
                >
                  {c.name} <span className="opacity-70">{c.count}</span>
                </button>
              ))}
            </div>
          )}

          {view === 'list' ? <Gallery data={listData} /> : <Table data={listData} />}

        </main>
        <div className="fixed inset-x-0 bottom-0 h-[50px]  w-full  flex  z-50 justify-center items-center bg-white ">
          <div className="pagination mt-5 mb-5 flex justify-center items-center">
            <button className=' text-xs sm:text-sm transition ease-in-out delay-150 bg-blue-500  hover:scale-110 hover:bg-indigo-500 duration-300p-2 p-2 rounded mr-5' onClick={handlePrevPage} disabled={currentPage === 1}>
              上一页
            </button>
            <span className="text-xs sm:text-sm">第 {`${currentPage}/${searchTotal}`} 页</span>
            <button className='text-xs sm:text-sm transition ease-in-out delay-150 bg-blue-500  hover:scale-110 hover:bg-indigo-500 duration-300 p-2 rounded ml-5' onClick={handleNextPage}>
              下一页</button>
            <div className="ml-5 flex items-center">
              <input
                type="number"
                value={inputPage}
                onChange={(e) => setInputPage(e.target.value)}
                className="border rounded p-2 w-20"
                placeholder="页码"
              />
              <button className='text-xs sm:text-sm transition ease-in-out delay-150 bg-blue-500 hover:scale-110 hover:bg-indigo-500 duration-300 p-2 rounded ml-2' onClick={handleJumpPage}>
                跳转
              </button>
            </div>
          </div>
        </div>
        <ToastContainer />
      </div>
    </>

  )
}