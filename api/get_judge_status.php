<?php
header("Content-Type: application/json; charset=UTF-8");
header("Access-Control-Allow-Origin: *");
header("Access-Control-Allow-Methods: GET, OPTIONS");
header("Access-Control-Allow-Headers: Content-Type, Access-Control-Allow-Headers, Authorization, X-Requested-With");

include_once '../config/database.php';

if ($_SERVER['REQUEST_METHOD'] == 'OPTIONS') {
    exit(0);
}

// 获取所有评委状态
$database = new Database();
$db = $database->getConnection();

try {
    // 获取所有评委信息，包括最后活动时间
    $query = "SELECT judge_name, status, last_active FROM judges ORDER BY id";
    $stmt = $db->prepare($query);
    $stmt->execute();
    
    $judges = $stmt->fetchAll(PDO::FETCH_ASSOC);
    
    // 检查离线超时（超过10秒未活动视为离线，提高实时性）
    $timeout = 10; // 10秒超时
    foreach ($judges as &$judge) {
        // 计算最后活动时间与当前时间的差值
        $lastActive = new DateTime($judge['last_active']);
        $now = new DateTime();
        $diff = $lastActive->diff($now);
        $secondsDiff = $diff->s + ($diff->i * 60) + ($diff->h * 3600);
        
        // 如果状态是在线但超过超时时间，更新为离线
        if ($judge['status'] === 'online' && $secondsDiff > $timeout) {
            $judge['status'] = 'offline';
            // 更新数据库中的状态
            $updateQuery = "UPDATE judges SET status = 'offline' WHERE judge_name = :judge_name";
            $updateStmt = $db->prepare($updateQuery);
            $updateStmt->bindParam(':judge_name', $judge['judge_name']);
            $updateStmt->execute();
        }
        
        // 添加详细的最后活动时间信息
        $judge['last_active_readable'] = $lastActive->format('Y-m-d H:i:s');
        $judge['inactive_seconds'] = $secondsDiff;
        $judge['inactive_text'] = $secondsDiff < 60 ? $secondsDiff . '秒前' : 
                               ($secondsDiff < 3600 ? floor($secondsDiff / 60) . '分钟前' : 
                               floor($secondsDiff / 3600) . '小时前');
        $judge['is_recent'] = $secondsDiff <= $timeout;
        $judge['last_active_timestamp'] = $lastActive->getTimestamp();
        $judge['current_timestamp'] = $now->getTimestamp();
    }
    
    echo json_encode(array(
        "success" => true,
        "judges" => $judges,
        "timestamp" => time()
    ));
} catch (Exception $e) {
    echo json_encode(array(
        "success" => false,
        "message" => "服务器错误: " . $e->getMessage()
    ));
}
?>